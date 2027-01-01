import { and, count, eq, isNull } from 'drizzle-orm';
import { db, type Conn } from '../../db';
import { posts, threads, users } from '../../db/schema';

/** Requests of people who cannot sign in. They are messages to the admins, who answer them in the inbox. */

/** From the sign-in page. Somebody who asks twice adds to the first message. */
export async function askForHelp(who: { id: number; name: string }, note: string) {
  await db.transaction(async tx => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, who.id)).for('update');
    const [old] = await tx
      .select({ id: threads.id })
      .from(threads)
      .where(and(eq(threads.kind, 'help'), eq(threads.personId, who.id), isNull(threads.archivedAt)));
    const text = note || 'I cannot sign in.';
    if (!old) {
      const [thread] = await tx
        .insert(threads)
        .values({ kind: 'help', title: 'Cannot sign in', personId: who.id, open: false, createdBy: who.id })
        .returning({ id: threads.id });
      await tx.insert(posts).values({ threadId: thread!.id, authorId: who.id, body: text });
      return;
    }
    const [{ total } = { total: 0 }] = await tx
      .select({ total: count() })
      .from(posts)
      .where(eq(posts.threadId, old.id));
    if (!note || total >= 10) return;
    await tx.insert(posts).values({ threadId: old.id, authorId: who.id, body: text });
    await tx.update(threads).set({ lastAt: new Date() }).where(eq(threads.id, old.id));
  });
}

/** A new code answers the request. */
export const helpGiven = (conn: Conn, personId: number) =>
  conn
    .update(threads)
    .set({ archivedAt: new Date() })
    .where(and(eq(threads.kind, 'help'), eq(threads.personId, personId), isNull(threads.archivedAt)));
