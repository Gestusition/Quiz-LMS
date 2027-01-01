import type { Request, RequestHandler, Response } from 'express';
import { z, type ZodType } from 'zod';
import type { CurrentUser } from '../modules/identity';
import { AppError, forbidden } from './errors';
import { RateLimit } from './throttle';

type Role = CurrentUser['role'];
export type Access = 'public' | 'signed-in' | Role | Role[];
type Out<S, Fallback> = S extends ZodType ? z.output<S> : Fallback;

interface Options<P, Q, B> {
  /** Who may call this. Leaving it out means everybody who is signed in. */
  access?: Access;
  params?: P;
  query?: Q;
  body?: B;
  status?: number;
  /** For work that is expensive or easy to misuse: this many at once, and then this many a minute, for each person. */
  rate?: [burst: number, perMinute: number];
}

interface Context<P, Q, B, U> {
  params: Out<P, Record<string, never>>;
  query: Out<Q, Record<string, never>>;
  body: Out<B, undefined>;
  user: U;
  req: Request;
  res: Response;
}

/** A request handler that checks access and input, and answers with what the function returns. */
export function route<
  P extends ZodType | undefined = undefined,
  Q extends ZodType | undefined = undefined,
  B extends ZodType | undefined = undefined,
  const A extends Access = 'signed-in'
>(
  options: Options<P, Q, B> & { access?: A },
  run: (context: Context<P, Q, B, A extends 'public' ? CurrentUser | undefined : CurrentUser>) => unknown,
  /** With 'next' this is only a check, and the handler after it answers. */
  then: 'answer' | 'next' = 'answer'
): RequestHandler {
  const { access = 'signed-in', params, query, body, status = 200, rate } = options;
  const limit = rate && new RateLimit(rate[0], rate[1] / 60);
  const handler: RequestHandler = async (req, res, next) => {
    const user = req.user;
    if (access !== 'public') {
      if (!user) throw new AppError(401, 'signed_out', 'Please sign in.');
      if (user.needsPassword) throw new AppError(403, 'needs_password', 'Choose a password first.');
      const roles = Array.isArray(access) ? access : [access];
      if (access !== 'signed-in' && !roles.includes(user.role)) throw forbidden();
    }
    limit?.take(user ? `${user.id}` : (req.ip ?? ''));
    const result = await run({
      params: params ? params.parse(req.params) : {},
      query: query ? query.parse(req.query) : {},
      body: body ? body.parse(req.body ?? {}) : undefined,
      user,
      req,
      res
    } as never);
    if (then === 'next') return next();
    if (res.headersSent) return;
    if (result === undefined) res.status(204).end();
    else res.status(status).json(result);
  };
  return Object.assign(handler, { about: { access, params, query, body, status, rate } satisfies About });
}

/** What a handler checks. The description of the API is made from this, so it cannot fall behind. */
export interface About {
  access: Access;
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
  status: number;
  rate?: [burst: number, perMinute: number];
}

export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);
export const required = (max: number, message = 'Please fill this in.') => text(max).min(1, message);
/** A moment with its time zone. A time without one would mean something else on every computer. */
export const moment = z.iso
  .datetime({ offset: true, error: 'Give the time together with its time zone.' })
  .transform(value => new Date(value));
export const day = z.iso.date('Give a date such as 2027-01-08.');
