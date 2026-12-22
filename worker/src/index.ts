import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { errorResponse } from './http';
import { createAnalyzeRoute } from './routes/analyze';
import { createCallModel } from './services/claude';
import type { AppEnv, Deps } from './types';

export function createApp(deps: Deps = { createCallModel }) {
  const app = new Hono<AppEnv>();

  // Zgodę CORS dostaje tylko strona z demo. Adres jest w wrangler.jsonc.
  app.use('*', (c, next) => cors({ origin: c.env.ALLOWED_ORIGIN })(c, next));

  app.get('/health', (c) => c.json({ status: 'ok' }));
  app.route('/analyze', createAnalyzeRoute(deps));

  // Nieznany błąd nie wycieka na zewnątrz: klient dostaje tylko kod.
  app.onError((_error, c) => errorResponse(c, 'INTERNAL'));

  return app;
}

export default createApp();
