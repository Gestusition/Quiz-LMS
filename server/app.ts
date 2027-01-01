import path from 'node:path';
import express, { Router, type RequestHandler } from 'express';
import { sql } from 'drizzle-orm';
import { config } from './config';
import { docsRoutes } from './openapi';
import { assistantRoutes } from './ai/routes';
import { db } from './db';
import { AppError, errorHandler, forbidden } from './lib/errors';
import { activityRoutes } from './modules/activity';
import { authRoutes } from './modules/auth';
import { attendanceRoutes } from './modules/attendance';
import { importRoutes } from './modules/import';
import { inboxRoutes } from './modules/inbox';
import { attemptRoutes } from './modules/attempts';
import { courseRoutes } from './modules/courses';
import { fileRoutes } from './modules/files';
import { gradeRoutes } from './modules/grades';
import { gradingRoutes } from './modules/grading';
import { myRoutes } from './modules/my';
import { pictureRoutes } from './modules/pictures';
import { overviewRoutes } from './modules/overview';
import { peopleRoutes, pickerRoutes } from './modules/people';
import { questionRoutes } from './modules/questions';
import { shareRoutes } from './modules/shares';
import { templateRoutes } from './modules/templates';
import { schoolRoutes } from './modules/school';
import { searchRoutes } from './modules/search';
import { loadUser } from './modules/session';
import { settingsRoutes } from './modules/settings';
import { submissionRoutes } from './modules/submissions';
import { workRoutes } from './modules/work';

const securityHeaders: RequestHandler = (_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    ...(config.secureCookies && { 'Strict-Transport-Security': 'max-age=31536000' })
  });
  next();
};

/** Another website can make a browser send a request with our cookie, but it cannot hide where the request comes from. */
const sameOrigin: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') throw forbidden('This request came from another website.');
  const { origin } = req.headers;
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host)) throw forbidden('This request came from another website.');
  next();
};

/** The built interface. Its files have a hash in their names, so a browser may keep them, and every other address is a page of the app. */
const website = () => {
  const folder = path.join(import.meta.dir, '../web/dist');
  return Router()
    .use('/assets', express.static(path.join(folder, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
    .use(express.static(folder, { index: false, maxAge: '1h' }))
    .get('/{*page}', (_req, res, next) => {
      res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: folder, cacheControl: false }, error => {
        if (error && !res.headersSent) next(new AppError(503, 'not_built', 'The interface is not built yet. Run: bun run build'));
      });
    });
};

export function createApp() {
  const api: Router = Router()
    .use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); })
    .get('/health', async (_req, res) => {
      await db.execute(sql`select 1`).catch(() => { throw new AppError(503, 'database', 'The database does not answer.'); });
      res.json({ ok: true });
    })
    .use(sameOrigin, express.json({ limit: '2mb' }), loadUser)
    .use(authRoutes, settingsRoutes, activityRoutes, peopleRoutes, pickerRoutes, schoolRoutes, courseRoutes, fileRoutes)
    .use(questionRoutes, shareRoutes, templateRoutes, workRoutes, attemptRoutes, submissionRoutes, gradingRoutes, gradeRoutes, myRoutes, attendanceRoutes, inboxRoutes, importRoutes, overviewRoutes, pictureRoutes, assistantRoutes, searchRoutes, docsRoutes(() => api))
    .use(() => { throw new AppError(404, 'not_found', 'This address does not exist.'); });

  return express()
    .disable('x-powered-by')
    .set('trust proxy', config.trustProxy)
    .use(securityHeaders)
    .use('/api', api)
    .use(website())
    .use(errorHandler);
}
