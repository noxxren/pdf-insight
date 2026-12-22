import type { Plugin } from 'vite';

/** Skrót SHA-256 w zapisie, którego wymaga Content Security Policy, np. 'sha256-...'. */
async function hashSource(source: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
}

/**
 * Polityka dla zbudowanej strony. Skrypty tylko z własnej domeny i skrypty wbudowane o znanym haszu,
 * połączenia tylko z własnym API, a wszystko, czego strona nie potrzebuje, jest zamknięte.
 */
export async function buildCsp(inlineScripts: string[], apiUrl: string): Promise<string> {
  const hashes = await Promise.all(inlineScripts.map(hashSource));

  return [
    "default-src 'none'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${new URL(apiUrl).origin}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

/** Skrypty zapisane w samym HTML (bez atrybutu src). */
export function findInlineScripts(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (match) => match[1] ?? '',
  );
}

/**
 * Wstawia politykę do zbudowanej strony. GitHub Pages nie ustawia nagłówków, więc polityka jest w
 * znaczniku meta. W trybie deweloperskim jej nie ma, bo blokowałaby przeładowywanie na żywo.
 */
export function cspPlugin(apiUrl: string): Plugin {
  return {
    name: 'pdf-insight-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        const content = await buildCsp(findInlineScripts(html), apiUrl);
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content },
            injectTo: 'head-prepend',
          },
        ];
      },
    },
  };
}
