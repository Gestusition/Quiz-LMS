import next from 'next';
import type { RequestHandler } from 'express';
import path from 'node:path';
import { config } from './config';

/** The pages, which Next.js draws in the same process. While somebody develops, they are built anew with every change. */
export async function preparePages(): Promise<RequestHandler> {
  const app = next({
    dev: config.developing,
    dir: path.join(import.meta.dir, '../web'),
    port: config.port
  });
  await app.prepare();
  const handle = app.getRequestHandler();
  return (req, res, fail) => void handle(req, res).catch(fail);
}
