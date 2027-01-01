import { and, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Passage } from '../../../shared/chat';
import { config } from '../../config';
import { db, type Tx } from '../../db';
import { files, materials, passages, sources, weeks } from '../../db/schema';
import { fold } from '../../../shared/text';
import type { ModelAccess } from './keys';
import { embed } from './model';
import { canRead, cut, readFileText, type Piece } from './read';

const MAX_PASSAGES = 900;
/** Read at most this many new files before an answer. The rest follows with the next question. */
const FILES_AT_ONCE = 12;

const write = async (tx: Tx, sourceId: number, pieces: Piece[]) => {
  const list = cut(pieces).slice(0, MAX_PASSAGES);
  for (let at = 0; at < list.length; at += 200)
    await tx
      .insert(passages)
      .values(list.slice(at, at + 200).map((row, index) => ({ ...row, sourceId, position: at + index })));
};

/** A document that only the assistant gets. */
export const addSource = (courseId: number, title: string, kind: 'file' | 'text', pieces: Piece[], userId: number) =>
  db.transaction(async tx => {
    const [row] = await tx.insert(sources).values({ courseId, title, kind, createdBy: userId }).returning();
    await write(tx, row!.id, pieces);
    return row!;
  });

async function readWeek(week: {
  id: number;
  courseId: number;
  number: number;
  title: string;
  summary: string;
  body: string;
}) {
  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(7422, ${week.id})`);
    await tx.delete(sources).where(and(eq(sources.weekId, week.id), eq(sources.kind, 'week')));
    const [row] = await tx
      .insert(sources)
      .values({ courseId: week.courseId, title: `Week ${week.number}, ${week.title}`, kind: 'week', weekId: week.id })
      .returning();
    await write(tx, row!.id, [{ place: '', text: [week.title, week.summary, week.body].filter(Boolean).join('\n\n') }]);
  });
}

async function readMaterial(row: {
  id: number;
  courseId: number;
  weekId: number;
  title: string;
  name: string;
  path: string;
}) {
  let pieces: Piece[] = [];
  let problem: string | null = null;
  try {
    pieces = await readFileText(row.name, await readFile(path.join(config.uploadDir, row.path)));
  } catch (error) {
    problem = (error as Error).message.startsWith('T') ? (error as Error).message : 'This file is missing.';
  }
  await db.transaction(async tx => {
    const [source] = await tx
      .insert(sources)
      .values({
        courseId: row.courseId,
        title: row.title,
        kind: 'file',
        weekId: row.weekId,
        materialId: row.id,
        problem
      })
      .onConflictDoNothing()
      .returning();
    if (source) await write(tx, source.id, pieces);
  });
}

/** Brings the library of a course up to date with its weeks and their files. */
export async function refreshSources(courseId: number) {
  const stale = await db
    .select({
      id: weeks.id,
      courseId: weeks.courseId,
      number: weeks.number,
      title: weeks.title,
      summary: weeks.summary,
      body: weeks.body
    })
    .from(weeks)
    .leftJoin(sources, and(eq(sources.weekId, weeks.id), eq(sources.kind, 'week')))
    .where(
      and(eq(weeks.courseId, courseId), sql`(${sources.id} is null or ${sources.indexedAt} < ${weeks.updatedAt})`)
    );
  for (const week of stale) await readWeek(week);
  const fresh = await db
    .select({
      id: materials.id,
      courseId: weeks.courseId,
      weekId: weeks.id,
      title: materials.title,
      name: files.name,
      path: files.path
    })
    .from(materials)
    .innerJoin(weeks, eq(weeks.id, materials.weekId))
    .innerJoin(files, eq(files.id, materials.fileId))
    .leftJoin(sources, eq(sources.materialId, materials.id))
    .where(and(eq(weeks.courseId, courseId), sql`${sources.id} is null`))
    .orderBy(desc(materials.id))
    .limit(60);
  const readable = fresh.filter(row => canRead(row.name)).slice(0, FILES_AT_ONCE);
  for (const row of readable) await readMaterial(row);
  return readable.length;
}

async function addEmbeddings(courseId: number, access: ModelAccess, signal?: AbortSignal) {
  const rows = await db
    .select({ id: passages.id, content: passages.content })
    .from(passages)
    .innerJoin(sources, eq(sources.id, passages.sourceId))
    .where(and(eq(sources.courseId, courseId), sql`${passages.embedding} is null`))
    .limit(256);
  if (!rows.length) return;
  const vectors = await embed(
    access,
    rows.map(row => row.content),
    signal
  );
  await db.transaction(async tx => {
    for (const [index, row] of rows.entries())
      await tx.update(passages).set({ embedding: vectors[index]! }).where(eq(passages.id, row.id));
  });
}

const closeness = (a: number[], b: number[]) => {
  if (a.length !== b.length) return -1;
  let [dot, left, right] = [0, 0, 0];
  for (let at = 0; at < a.length; at += 1) {
    dot += a[at]! * b[at]!;
    left += a[at]! ** 2;
    right += b[at]! ** 2;
  }
  return left && right ? dot / Math.sqrt(left * right) : -1;
};

export interface Found extends Passage {
  content: string;
}
/**
 * Finds what fits a question, by its words and, if there is a model for it, by its meaning as well. A passage that both
 * ways put high comes first.
 */
export async function search(
  courseId: number,
  query: string,
  {
    access,
    sourceIds,
    limit = 6,
    signal
  }: { access?: ModelAccess; sourceIds?: number[]; limit?: number; signal?: AbortSignal }
): Promise<Found[]> {
  const within = and(eq(sources.courseId, courseId), sourceIds?.length ? inArray(sources.id, sourceIds) : undefined);
  const words = [...new Set(fold(query).match(/[\p{L}\d]{3,}/gu) ?? [])].slice(0, 20);
  const ranked: number[][] = [];
  if (words.length) {
    const wanted = sql`to_tsquery('simple', ${[...new Set(words.flatMap(word => [word, word.replaceAll('i', 'ı')]))].map(word => `${word}:*`).join(' | ')})`;
    const rows = await db
      .select({ id: passages.id })
      .from(passages)
      .innerJoin(sources, eq(sources.id, passages.sourceId))
      .where(and(within, sql`to_tsvector('simple', ${passages.content}) @@ ${wanted}`))
      .orderBy(desc(sql`ts_rank_cd(to_tsvector('simple', ${passages.content}), ${wanted}, 1)`))
      .limit(24);
    ranked.push(rows.map(row => row.id));
  }
  if (access?.embeddingModel) {
    try {
      await addEmbeddings(courseId, access, signal);
      const [target] = await embed(access, [query.slice(0, 1000)], signal);
      const rows = await db
        .select({ id: passages.id, embedding: passages.embedding })
        .from(passages)
        .innerJoin(sources, eq(sources.id, passages.sourceId))
        .where(and(within, isNotNull(passages.embedding)))
        .limit(6000);
      ranked.push(
        rows
          .map(row => ({ id: row.id, near: closeness(target!, row.embedding!) }))
          .sort((a, b) => b.near - a.near)
          .slice(0, 24)
          .map(row => row.id)
      );
    } catch (error) {
      if (signal?.aborted) throw error; /* The words alone are good enough to go on. */
    }
  }
  const score = new Map<number, number>();
  for (const list of ranked) list.forEach((id, index) => score.set(id, (score.get(id) ?? 0) + 1 / (20 + index)));
  const best = [...score]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  if (!best.length) return [];
  const rows = await db
    .select({ id: passages.id, title: sources.title, place: passages.place, content: passages.content })
    .from(passages)
    .innerJoin(sources, eq(sources.id, passages.sourceId))
    .where(inArray(passages.id, best));
  return best.flatMap(id => rows.find(row => row.id === id) ?? []);
}

export const listSources = async (courseId: number) =>
  (
    await db
      .select({
        id: sources.id,
        title: sources.title,
        kind: sources.kind,
        problem: sources.problem,
        own: sql<boolean>`${sources.weekId} is null`,
        indexedAt: sources.indexedAt,
        passages: sql<number>`(select count(*) from ${passages} p where p.source_id = ${sources}.id)`.mapWith(Number)
      })
      .from(sources)
      .where(eq(sources.courseId, courseId))
  ).sort((a, b) => Number(b.own) - Number(a.own) || a.title.localeCompare(b.title, 'tr', { numeric: true }));
export type SourceList = Awaited<ReturnType<typeof listSources>>;

export async function getPassage(id: number) {
  const [row] = await db
    .select({
      id: passages.id,
      sourceId: passages.sourceId,
      position: passages.position,
      courseId: sources.courseId,
      title: sources.title,
      place: passages.place,
      content: passages.content,
      weekId: sources.weekId
    })
    .from(passages)
    .innerJoin(sources, eq(sources.id, passages.sourceId))
    .where(eq(passages.id, id));
  return row;
}
