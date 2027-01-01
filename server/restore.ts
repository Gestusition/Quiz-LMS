/** `bun run restore latest --yes` puts a backup back. Without a name it lists what there is. */
import { listBackups, restore } from './lib/backup';

const [name, sure] = process.argv.slice(2);
try {
  if (!name) {
    const list = await listBackups();
    console.log(
      list.length
        ? list.map(row => `${row.name}  ${(row.bytes / 1e6).toFixed(1)} MB`).join('\n')
        : 'There are no backups.'
    );
  } else if (sure !== '--yes') {
    console.log(
      `This replaces everything in the database. Stop Quiz LMS first, and then run: bun run restore ${name} --yes`
    );
    process.exitCode = 1;
  } else {
    const done = await restore(name);
    console.log(`${done.name} is back, with ${done.files} missing files. Start Quiz LMS again.`);
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
