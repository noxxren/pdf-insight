import type { MiddlewareHandler } from 'hono';
import { errorResponse } from '../http';
import type { AppEnv } from '../types';

/** Przepuszcza kilka żądań na minutę z jednego adresu. Limit jest ustawiony w wrangler.jsonc. */
export const rateLimit: MiddlewareHandler<AppEnv> = async (c, next) => {
  const key = c.req.header('cf-connecting-ip') ?? 'unknown';
  const { success } = await c.env.RATE_LIMITER.limit({ key });
  if (!success) return errorResponse(c, 'RATE_LIMITED');
  await next();
};
