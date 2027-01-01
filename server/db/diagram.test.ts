import { expect, test } from 'bun:test';
import { databaseDoc, DOC } from './diagram';

test('the page about the database is up to date', async () => {
  expect(await Bun.file(DOC).text()).toBe(databaseDoc());
});
