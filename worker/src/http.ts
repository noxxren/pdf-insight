import type { ErrorCode } from '@pdf-insight/shared';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AppEnv } from './types';

const STATUS: Record<ErrorCode, ContentfulStatusCode> = {
  INVALID_REQUEST: 400,
  TEXT_TOO_LONG: 413,
  RATE_LIMITED: 429,
  AI_REFUSED: 422,
  AI_BAD_OUTPUT: 502,
  AI_UNAVAILABLE: 503,
  INTERNAL: 500,
};

/** Każdy błąd ma ten sam kształt: { error: { code } }. */
export function errorResponse(c: Context<AppEnv>, code: ErrorCode) {
  return c.json({ error: { code } }, STATUS[code]);
}
