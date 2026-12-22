import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

describe('motyw jasny i ciemny', () => {
  const key = /THEME_STORAGE_KEY = '([^']+)'/.exec(read('web/src/lib/theme.ts'))?.[1];

  it.each(['web/index.html', 'web/test.html'])(
    'skrypt w %s używa tego samego klucza pamięci co aplikacja',
    (page) => {
      expect(key).toBeDefined();
      expect(read(page)).toContain(`localStorage.getItem('${key}')`);
    },
  );

  it('skrypt w index.html ustawia atrybut, którego używa CSS', () => {
    expect(read('web/index.html')).toContain("document.documentElement.dataset.theme = 'dark'");
    expect(read('web/src/index.css')).toContain("[data-theme='dark']");
  });
});
