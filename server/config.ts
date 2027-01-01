import path from 'node:path';

const env = process.env;
const production = env.NODE_ENV === 'production';

if (production && !env.DATABASE_URL) throw new Error('DATABASE_URL is missing.');

export const config = {
  production,
  port: Number(env.PORT) || 3000,
  databaseUrl: env.DATABASE_URL || 'postgres://quiz:quiz@localhost:5432/quiz',
  uploadDir: path.resolve(env.UPLOAD_DIR || 'data/files'),
  /** Number of proxies in front of the server, so that limits count the real address. */
  trustProxy: Number(env.TRUST_PROXY) || 0,
  /** Cookies are sent over https only. Turn this off just for plain http in a local network. */
  secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : production,
  maxUploadBytes: (Number(env.MAX_UPLOAD_MB) || 50) * 1024 * 1024
};
