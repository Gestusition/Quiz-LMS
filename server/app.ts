import { randomBytes } from 'node:crypto';
import express, { Router, type RequestHandler } from 'express';
import { sql } from 'drizzle-orm';
import { config } from './config';
import { docsRoutes } from './openapi';
import { assistantRoutes } from './modules/assistant';
import { db } from './db';
import { AppError, errorHandler, forbidden } from './lib/errors';
import { RateLimit } from './lib/throttle';
import {
  activityRoutes,
  appManifest,
  backupRoutes,
  pictureRoutes,
  schoolRoutes,
  settingsRoutes
} from './modules/platform';
import { authRoutes, peopleRoutes, pickerRoutes, loadUser } from './modules/identity';
import { attendanceRoutes, courseRoutes, fileRoutes, shareRoutes } from './modules/courses';
import { importRoutes, personalRoutes, myRoutes, overviewRoutes, searchRoutes } from './modules/pages';
import { inboxRoutes } from './modules/messages';
import {
  attemptRoutes,
  gradeRoutes,
  gradingRoutes,
  questionRoutes,
  templateRoutes,
  submissionRoutes,
  workRoutes
} from './modules/assessment';

const securityHeaders: RequestHandler = (req, res, next) => {
  // Only scripts that carry the word of this answer may run. Next.js reads the word from the request.
  const word = randomBytes(16).toString('base64');
  const policy = `default-src 'self'; script-src 'self' 'nonce-${word}'${config.developing ? " 'unsafe-eval'" : ''}; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'`;
  req.headers['content-security-policy'] = policy;
  res.set({
    'Content-Security-Policy': policy,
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
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host))
    throw forbidden('This request came from another website.');
  next();
};

/**
 * Nobody needs more than this by hand. People are counted on their own, because a whole school can share one address.
 * The address counts only for those who are not signed in.
 */
const reads = new RateLimit(300, 10);
const writes = new RateLimit(120, 4);
const strangers = new RateLimit(1500, 25);
const steady: RequestHandler = (req, _res, next) => {
  if (!req.user) strangers.take(req.ip ?? '');
  else (req.method === 'GET' || req.method === 'HEAD' ? reads : writes).take(`${req.user.id}`);
  next();
};

/** Until the pages are there, which is for a moment after the start, and in tests. */
const noPages: RequestHandler = (_req, _res, next) => {
  next(new AppError(503, 'not_built', 'The pages are not ready yet.'));
};

export function createApp(pages: RequestHandler = noPages) {
  let healthy = 0;
  const api: Router = Router()
    .use((_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    })
    // Asked by everybody, so the answer is kept for a moment.
    .get('/health', async (_req, res) => {
      if (Date.now() - healthy > 2_000) await db.execute(sql`select 1`);
      healthy = Date.now();
      res.json({ ok: true });
    })
    .use(sameOrigin, loadUser, steady, express.json({ limit: '2mb' }))
    .use(
      authRoutes,
      settingsRoutes,
      backupRoutes,
      activityRoutes,
      peopleRoutes,
      pickerRoutes,
      schoolRoutes,
      courseRoutes,
      fileRoutes
    )
    .use(
      questionRoutes,
      shareRoutes,
      templateRoutes,
      workRoutes,
      attemptRoutes,
      submissionRoutes,
      gradingRoutes,
      gradeRoutes,
      myRoutes,
      attendanceRoutes,
      inboxRoutes,
      importRoutes,
      personalRoutes,
      overviewRoutes,
      pictureRoutes,
      assistantRoutes,
      searchRoutes,
      docsRoutes(() => api)
    )
    .use(() => {
      throw new AppError(404, 'not_found', 'This address does not exist.');
    });

  return express()
    .disable('x-powered-by')
    .set('trust proxy', config.trustProxy)
    .use(securityHeaders)
    .use('/api', api)
    .get('/manifest.webmanifest', appManifest)
    .use(pages)
    .use(errorHandler);
}
