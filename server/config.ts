import path from 'node:path';

const env = process.env;
const production = env.NODE_ENV === 'production';

if (production && !env.DATABASE_URL) throw new Error('DATABASE_URL is missing.');

/** These stand in examples all over the internet, so they protect nothing. */
const weak = ['', 'quiz', 'postgres', 'password', 'admin'];
if (production && env.DATABASE_URL && URL.canParse(env.DATABASE_URL)) {
  const { password, hostname } = new URL(env.DATABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname) && weak.includes(decodeURIComponent(password)))
    throw new Error(
      'The password of the database is one that everybody knows. Run ./setup.sh, which makes a safe one.'
    );
}

export const config = {
  production,
  /** Pages are built while somebody works on them. That needs a looser security policy, which no school should run. */
  developing: !production && env.NODE_ENV !== 'test',
  port: Number(env.PORT) || 3000,
  databaseUrl: env.DATABASE_URL || 'postgres://quiz:quiz@localhost:5432/quiz',
  uploadDir: path.resolve(env.UPLOAD_DIR || 'data/files'),
  /** Number of proxies in front of the server, so that limits count the real address. */
  trustProxy: Number(env.TRUST_PROXY) || 0,
  /** Cookies are sent over https only. Turn this off just for plain http in a local network. */
  secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : production,
  maxUploadBytes: (Number(env.MAX_UPLOAD_MB) || 50) * 1024 * 1024,
  /** How much one person may keep here, all files and pictures together. */
  studentStorage: (Number(env.STUDENT_STORAGE_MB) || 500) * 1024 * 1024,
  staffStorage: (Number(env.STAFF_STORAGE_MB) || 20_000) * 1024 * 1024,
  /** Uploads stop before the disk is full, because the database needs room as well. */
  minFreeBytes: (Number(env.MIN_FREE_MB) || 1000) * 1024 * 1024,
  /** Where backups go. Without it there are none. */
  backupDir: env.BACKUP_DIR ? path.resolve(env.BACKUP_DIR) : null,
  backupDays: Number(env.BACKUP_DAYS) || 14,
  /** The log of who changed what is kept this long. */
  logDays: Number(env.LOG_DAYS) || 730,
  /** An address that takes messages when something is wrong, such as a webhook of Slack, Teams or Discord. */
  alertUrl: env.ALERT_URL || null,
  site: env.SITE_ADDRESS || ''
};
