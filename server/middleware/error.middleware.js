// Central error handling: every error ends up here and becomes
// { "error": { "message": "...", "details"?: ... } }
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

// PostgreSQL error codes we translate into meaningful HTTP responses.
const PG_ERRORS = {
  '23505': [409, 'A record with these values already exists.'],
  '23P01': [409, 'This time slot conflicts with an existing confirmed booking.'],
  '23503': [409, 'A related record does not exist or is still in use.'],
  '23514': [400, 'The submitted data breaks a validation rule.'],
  '22P02': [400, 'The submitted data has an invalid format.'],
};

export function notFound(req, _res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Express recognises error handlers by their four parameters.
export function errorHandler(err, _req, res, _next) {
  let status = 500;
  let message = 'Something went wrong on the server.';
  let details;

  if (err instanceof HttpError) {
    ({ status, message, details } = err);
  } else if (err.code && PG_ERRORS[err.code]) {
    [status, message] = PG_ERRORS[err.code];
    if (!env.isProduction) details = { constraint: err.constraint };
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'The request body is too large.';
  }

  if (status >= 500) console.error('[error]', err);

  const body = { error: { message } };
  if (details) body.error.details = details;
  if (status >= 500 && !env.isProduction && !(err instanceof HttpError)) body.error.debug = err.message;

  res.status(status).json(body);
}
