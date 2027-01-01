/** The kinds of columns that every table uses. */
import { sql } from 'drizzle-orm';
import { customType, integer, numeric, timestamp, type AnyPgColumn } from 'drizzle-orm/pg-core';

export const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
/**
 * JSON as it is. The column type of Drizzle parses text a second time, which turns the answer "1" into the number 1.
 */
export const json = <T>() =>
  customType<{ data: T; driverData: string }>({
    dataType: () => 'jsonb',
    toDriver: value => JSON.stringify(value),
    fromDriver: value => value as unknown as T
  })();
export const at = () => timestamp({ withTimezone: true, mode: 'date' });
export const created = () => at().notNull().defaultNow();
export const updated = () =>
  at()
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
export const score = () => numeric({ precision: 8, scale: 2, mode: 'number' });
export const lower = (column: AnyPgColumn) => sql`lower(${column})`;
