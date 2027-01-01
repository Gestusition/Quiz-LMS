import { randomBytes } from 'node:crypto';
import { config } from '../config';

/** What went wrong since yesterday, for the overview of the admins. It lives as long as the server runs. */
const troubles = new Map<string, { text: string; count: number; last: Date; told: number }>();
const DAY = 86_400_000;
const QUIET_MS = 30 * 60_000;

/** Errors of the database carry the values of the query, such as answers and names. They must not get into a log. */
function describe(error: unknown) {
  const source = ((error as { cause?: unknown })?.cause ?? error) as
    { message?: string; code?: string; stack?: string; constraint?: string } | undefined;
  return {
    message: String(source?.message ?? source).slice(0, 500),
    code: source?.code,
    constraint: source?.constraint,
    // The first line repeats the message. What follows are only places in the code.
    stack: source?.stack
      ?.split('\n')
      .filter(line => /^\s+at /.test(line))
      .slice(0, 8)
      .map(line => line.trim())
  };
}

const write = (line: object) => console.error(JSON.stringify({ at: new Date().toISOString(), ...line }));

/** Tells the people who run the server, at most twice an hour about the same thing. Names of people never go in here. */
export async function alert(key: string, text: string) {
  const old = troubles.get(key);
  const tell = !old || Date.now() - old.told > QUIET_MS;
  troubles.set(key, { text, count: (old?.count ?? 0) + 1, last: new Date(), told: tell ? Date.now() : old.told });
  if (troubles.size > 200)
    for (const [name, row] of troubles) if (Date.now() - row.last.getTime() > DAY) troubles.delete(name);
  if (!tell) return;
  write({ level: 'alert', key, text });
  if (!config.alertUrl) return;
  // Slack, Mattermost and Teams read `text`, and Discord reads `content`.
  const message = `Quiz LMS${config.site ? ` (${config.site})` : ''}: ${text}`;
  await fetch(config.alertUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: message, content: message }),
    signal: AbortSignal.timeout(10_000)
  }).catch(() => write({ level: 'error', where: 'alert', message: 'The address for alerts does not answer.' }));
}

/** It works again, so the next trouble of this kind is news. */
export const calm = (key: string) => {
  troubles.delete(key);
};
export const recentTroubles = () =>
  [...troubles]
    .filter(([, row]) => Date.now() - row.last.getTime() < DAY)
    .map(([key, { text, count, last }]) => ({ key, text, count, last }));

/** Codes that say that the database is away, restarting, or too slow. */
const AWAY = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  '57P01',
  '57P02',
  '57P03',
  '57014',
  '53300',
  '08006',
  '08001',
  '55P03'
]);
export const isAway = (error: unknown) => {
  const { code = '', message = '' } = ((error as { cause?: unknown })?.cause ?? error ?? {}) as {
    code?: string;
    message?: string;
  };
  return (
    AWAY.has(code) || /timeout exceeded when trying to connect|Query read timeout|Connection terminated/i.test(message)
  );
};
export const tellAway = () => void alert('database', 'The database does not answer, or takes too long.');

/** Writes an error down and returns a short reference, which the person who saw it can pass on. */
export function report(where: string, error: unknown) {
  const reference = randomBytes(4).toString('hex').toUpperCase();
  const about = describe(error);
  write({ level: 'error', where, reference, ...about });
  if (isAway(error)) tellAway();
  else
    void alert(
      `error ${where} ${about.code ?? about.message.slice(0, 60)}`,
      `An error in ${where}. Look for ${reference} in the log.`
    );
  return reference;
}
