import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';

/**
 * The server is one program made of parts. Each part has a folder in `modules` and an `index.ts` that says what the
 * others may use. A part may use those above it in this list, and never the other way round.
 */
const ORDER = ['platform', 'identity', 'courses', 'assessment', 'messages', 'assistant', 'pages'];

const MODULES = path.join(import.meta.dir, 'modules');
const files = [...new Bun.Glob('**/*.ts').scanSync(MODULES)].filter(file => !file.endsWith('.test.ts'));
const importsOf = async (file: string) => {
  const text = await Bun.file(path.join(MODULES, file)).text();
  return [...text.matchAll(/^(?:import|export) (type )?.*?from '(\.[^']+)';$/gms)].flatMap(([, type, from]) => {
    const target = path.relative(MODULES, path.resolve(MODULES, path.dirname(file), from!));
    return target.startsWith('..') ? [] : [{ type: Boolean(type), target }];
  });
};
const partOf = (file: string) => file.split('/')[0]!;

test('every part is in the list and has a public face', () => {
  expect([...new Set(files.map(partOf))].sort()).toEqual([...ORDER].sort());
  for (const part of ORDER) expect(existsSync(path.join(MODULES, part, 'index.ts'))).toBe(true);
});

test('a part uses another one only through its index, and only in one direction', async () => {
  const wrong: string[] = [];
  for (const file of files)
    for (const { type, target } of await importsOf(file)) {
      const [from, to] = [partOf(file), partOf(target)];
      if (from === to) {
        if (target === to) wrong.push(`${file} uses the index of its own part`);
        continue;
      }
      if (target !== to) wrong.push(`${file} reaches into ${target}`);
      // Types are gone when the program runs, so they may point anywhere.
      if (!type && ORDER.indexOf(to) >= ORDER.indexOf(from)) wrong.push(`${file} may not use ${to}`);
    }
  expect(wrong).toEqual([]);
});

test('no two files need each other', async () => {
  const needs = new Map(
    await Promise.all(
      files.map(
        async file =>
          [
            file,
            (await importsOf(file))
              .filter(row => !row.type)
              .map(({ target }) =>
                existsSync(path.join(MODULES, `${target}.ts`)) ? `${target}.ts` : `${target}/index.ts`
              )
          ] as const
      )
    )
  );
  const done = new Set<string>();
  const visit = (file: string, trail: string[]): string[] | null => {
    if (trail.includes(file)) return [...trail.slice(trail.indexOf(file)), file];
    if (done.has(file)) return null;
    for (const next of needs.get(file) ?? []) {
      const circle = visit(next, [...trail, file]);
      if (circle) return circle;
    }
    done.add(file);
    return null;
  };
  expect(files.map(file => visit(file, [])).find(Boolean) ?? null).toBeNull();
});

test('the tables of a part are in one file, and everybody imports them from the index', async () => {
  const wrong = [];
  for (const file of new Bun.Glob('**/*.ts').scanSync(import.meta.dir)) {
    if (
      !file.startsWith('db/') &&
      /from '[^']*db\/schema\//.test(await Bun.file(path.join(import.meta.dir, file)).text())
    )
      wrong.push(file);
  }
  expect(wrong).toEqual([]);
});
