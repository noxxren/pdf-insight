import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createAnalyzeController } from '../controllers/analyzeController';
import { errorResponse } from '../http';
import { rateLimit } from '../middleware/rateLimit';
import type { AppEnv, Deps } from '../types';

// Z zapasem na znaki specjalne w JSON. Większe ciało odrzucamy, zanim ktokolwiek je przeczyta.
export const MAX_BODY_SIZE = 200_000;

export function createAnalyzeRoute(deps: Deps) {
  const route = new Hono<AppEnv>();
  route.post(
    '/',
    rateLimit,
    // Liczy bajty także wtedy, gdy żądanie nie ma nagłówka Content-Length (zapis chunkowany).
    bodyLimit({ maxSize: MAX_BODY_SIZE, onError: (c) => errorResponse(c, 'TEXT_TOO_LONG') }),
    createAnalyzeController(deps),
  );
  return route;
}
