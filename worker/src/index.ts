import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Env = {
  ALLOWED_ORIGIN: string;
};

const app = new Hono<{ Bindings: Env }>();

// Zgodę CORS dostaje tylko strona z demo. Adres jest w wrangler.jsonc.
app.use('*', (c, next) => cors({ origin: c.env.ALLOWED_ORIGIN })(c, next));

app.get('/health', (c) => c.json({ status: 'ok' }));

export default app;
