/** `bun run backup` makes a backup right now. */
import { backUp } from './lib/backup';

try {
  console.log(`Made ${await backUp('hand')}.`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
