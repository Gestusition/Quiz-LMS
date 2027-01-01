import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { isAway, report, tellAway } from './alerts';

/** An error that the person can read and do something about. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
    /** Seconds until it makes sense to try again. */ readonly retryAfter?: number
  ) {
    super(message);
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) =>
  new AppError(400, 'invalid', message, fields);
export const forbidden = (message = 'You do not have access to this.') => new AppError(403, 'forbidden', message);
export const notFound = (what: string) => new AppError(404, 'not_found', `${what} was not found.`);
export const conflict = (message: string, fields?: Record<string, string>) =>
  new AppError(409, 'conflict', message, fields);

/** What to say when a unique index refuses a value, by the name of the index. */
const TAKEN: Record<string, [field: string, message: string]> = {
  users_number: ['number', 'Somebody else has this number.'],
  users_email: ['email', 'Somebody else has this email.'],
  faculties_name: ['name', 'There is a faculty with this name.'],
  departments_name: ['name', 'This faculty has a department with this name.'],
  classes_section: ['section', 'This year has a section with this name.'],
  terms_name: ['name', 'There is a term with this name.'],
  courses_code: ['code', 'This term has a course with this code.'],
  weeks_number: ['number', 'This course has a week with this number.'],
  grade_groups_name: ['name', 'This course has a group with this name.']
};

const databaseError = (error: unknown): AppError | null => {
  const source = (error as { cause?: unknown })?.cause ?? error;
  const { code, constraint } = (source ?? {}) as { code?: string; constraint?: string };
  if (isAway(error)) {
    tellAway();
    return new AppError(503, 'database', 'The server is busy. Please try again in a moment.', undefined, 5);
  }
  if (code === '23505') {
    const [field, message] = TAKEN[constraint ?? ''] ?? ['', 'This already exists.'];
    return conflict(message, field ? { [field]: message } : undefined);
  }
  if (code === '23503') return conflict('Something else still uses this, or it is gone.');
  if (code === '23514') return badRequest('A value is out of range.');
  if (code === '22003') return badRequest('A number is too large.');
  return null;
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  let known: AppError | null = null;
  if (error instanceof AppError) known = error;
  else if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message;
    known = badRequest(Object.values(fields)[0] ?? 'Please check the form.', fields);
  } else if (error?.type === 'entity.parse.failed') known = badRequest('The request is not valid JSON.');
  else if (error?.type === 'entity.too.large' || error?.code === 'LIMIT_FILE_SIZE') {
    known = new AppError(413, 'too_large', 'This is too large.');
  } else known = databaseError(error);

  if (!known)
    known = new AppError(
      500,
      'server',
      `Something went wrong on our side. Please try again. If it stays, tell your administrator this number: ${report(`${req.method} ${req.route?.path ?? 'request'}`, error)}`
    );
  if (known.retryAfter) res.set('Retry-After', String(known.retryAfter));
  res.status(known.status).json({ error: { code: known.code, message: known.message, fields: known.fields } });
};
