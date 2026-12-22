import { Hono } from 'hono';
import { createAnalyzeController } from '../controllers/analyzeController';
import { rateLimit } from '../middleware/rateLimit';
import type { AppEnv, Deps } from '../types';

export function createAnalyzeRoute(deps: Deps) {
  const route = new Hono<AppEnv>();
  route.post('/', rateLimit, createAnalyzeController(deps));
  return route;
}
