import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCsp, cspPlugin, findInlineScripts } from '../web/csp';

const indexHtml = readFileSync('web/index.html', 'utf8');
const api = 'https://api.example.workers.dev/ścieżka';

const sha256 = (source: string) =>
  `'sha256-${createHash('sha256').update(source).digest('base64')}'`;

describe('Content Security Policy', () => {
  it('rozpoznaje tylko skrypty zapisane w samym HTML', () => {
    const html =
      '<script src="/a.js"></script><script type="module" src="/b.js"></script><script>x()</script>';

    expect(findInlineScripts(html)).toEqual(['x()']);
  });

  it('wpisuje hasz skryptu motywu z index.html, więc zmiana skryptu bez nowego skrótu jest niemożliwa', async () => {
    const [theme] = findInlineScripts(indexHtml);

    expect(theme).toContain('pdf-insight-theme');
    expect(await buildCsp([theme ?? ''], api)).toContain(sha256(theme ?? ''));
  });

  it('zamyka wszystko, czego strona nie potrzebuje', async () => {
    const csp = await buildCsp([], api);

    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
  });

  it('pozwala łączyć się tylko z własnym API, bez ścieżki w adresie', async () => {
    const csp = await buildCsp([], api);

    expect(csp).toContain("connect-src 'self' https://api.example.workers.dev;");
    expect(csp).not.toContain('ścieżka');
  });

  it('działa tylko przy budowaniu, a w trybie deweloperskim nie przeszkadza', () => {
    expect(cspPlugin(api).apply).toBe('build');
  });

  it('wstawia politykę na początek head, przed skryptami', async () => {
    const hook = cspPlugin(api).transformIndexHtml;
    const handler = typeof hook === 'object' && 'handler' in hook ? hook.handler : null;

    const tags = await (handler as (html: string) => Promise<unknown>)?.call({}, indexHtml);

    expect(tags).toEqual([
      expect.objectContaining({
        tag: 'meta',
        injectTo: 'head-prepend',
        attrs: expect.objectContaining({ 'http-equiv': 'Content-Security-Policy' }),
      }),
    ]);
  });
});
