import { describe, expect, it } from 'vitest';
import {
  importsOf,
  isTestFile,
  readSources,
  readTrackedTextFiles,
  resolveImport,
  stripComments,
  type Source,
} from './sources';

const all = readSources('web/src', 'worker/src', 'shared/src');
const production = all.filter((source) => !isTestFile(source.path));
const under = (sources: Source[], prefix: string) =>
  sources.filter((source) => source.path.startsWith(prefix));

/** Zwraca opisy naruszeń: plik i import, który łamie regułę. */
function badImports(sources: Source[], isForbidden: (target: string) => boolean): string[] {
  return sources.flatMap((source) =>
    importsOf(source.text)
      .map((specifier) => resolveImport(source.path, specifier))
      .filter(isForbidden)
      .map((target) => `${source.path} importuje ${target}`),
  );
}

const startsWithAny = (target: string, prefixes: string[]) =>
  prefixes.some((prefix) => target.startsWith(prefix));

describe('1. Zapytania sieciowe są tylko w web/src/api', () => {
  it('nie ma fetch( poza folderem api', () => {
    const outside = under(production, 'web/src').filter((s) => !s.path.startsWith('web/src/api/'));

    const violations = outside
      .filter((source) => /\bfetch\s*\(/.test(stripComments(source.text)))
      .map((source) => source.path);

    expect(violations).toEqual([]);
  });
});

describe('2. Strona i Worker nie znają się nawzajem', () => {
  it('web nie importuje z worker', () => {
    const forbidden = (target: string) => startsWithAny(target, ['worker/', '@pdf-insight/worker']);

    expect(badImports(under(all, 'web/'), forbidden)).toEqual([]);
  });

  it('worker nie importuje z web', () => {
    const forbidden = (target: string) => startsWithAny(target, ['web/', '@pdf-insight/web']);

    expect(badImports(under(all, 'worker/'), forbidden)).toEqual([]);
  });
});

describe('3. shared nie zależy od niczego poza Zod', () => {
  it('importuje tylko własne pliki i zod (testy także vitest)', () => {
    const violations = under(all, 'shared/').flatMap((source) => {
      const allowed = isTestFile(source.path) ? ['zod', 'vitest'] : ['zod'];
      return badImports(
        [source],
        (target) => !target.startsWith('shared/') && !allowed.includes(target),
      );
    });

    expect(violations).toEqual([]);
  });
});

describe('4. Kierunek zależności po stronie web', () => {
  it('lib i api nie importują z components ani z App', () => {
    const lower = [...under(production, 'web/src/lib/'), ...under(production, 'web/src/api/')];
    const forbidden = (target: string) =>
      startsWithAny(target, ['web/src/components', 'web/src/App']);

    expect(badImports(lower, forbidden)).toEqual([]);
  });
});

describe('5. Warstwy Workera: route → controller → service', () => {
  const layers: Record<string, string[]> = {
    'worker/src/services/': [
      'worker/src/controllers',
      'worker/src/routes',
      'worker/src/middleware',
    ],
    'worker/src/middleware/': [
      'worker/src/controllers',
      'worker/src/routes',
      'worker/src/services',
    ],
    'worker/src/controllers/': ['worker/src/routes'],
  };

  it.each(Object.entries(layers))(
    '%s nie importuje wyższych warstw',
    (layer, forbiddenPrefixes) => {
      const forbidden = (target: string) => startsWithAny(target, forbiddenPrefixes);

      expect(badImports(under(production, layer), forbidden)).toEqual([]);
    },
  );
});

describe('6. Biblioteki zewnętrzne mają jedno miejsce', () => {
  it('SDK Claude jest importowane tylko w worker/src/services', () => {
    const outside = production.filter((source) => !source.path.startsWith('worker/src/services/'));

    expect(badImports(outside, (target) => target.startsWith('@anthropic-ai/sdk'))).toEqual([]);
  });

  it('pdf.js jest importowany tylko w web/src/lib/readPdf.ts', () => {
    const outside = production.filter((source) => source.path !== 'web/src/lib/readPdf.ts');

    expect(badImports(outside, (target) => target.startsWith('pdfjs-dist'))).toEqual([]);
  });
});

describe('7. Brak niebezpiecznego wstawiania HTML', () => {
  it('web nie używa dangerouslySetInnerHTML', () => {
    const violations = under(production, 'web/src')
      .filter((source) => source.text.includes('dangerouslySetInnerHTML'))
      .map((source) => source.path);

    expect(violations).toEqual([]);
  });
});

describe('8. Klucz API nie trafia do strony ani do repozytorium', () => {
  const tracked = readTrackedTextFiles();
  // Fragmenty składamy z części, żeby ten plik sam nie wyglądał jak wyciek.
  const keyPrefix = 'sk-' + 'ant-';

  it('nazwa ANTHROPIC_API_KEY występuje tylko w worker/ i w dokumentach', () => {
    const violations = tracked
      .filter((file) => file.text.includes('ANTHROPIC_API_KEY'))
      .filter((file) => !startsWithAny(file.path, ['worker/', 'docs/', 'architecture/']))
      .filter((file) => !/\.md$/.test(file.path))
      .map((file) => file.path);

    expect(violations).toEqual([]);
  });

  it('zmienne VITE_* nie mają w nazwie KEY, SECRET ani TOKEN', () => {
    const names = tracked
      .filter((file) => file.path.startsWith('web/') || file.path.startsWith('.github/'))
      .flatMap((file) =>
        [...file.text.matchAll(/VITE_[A-Z0-9_]+/g)].map((match) => `${file.path}: ${match[0]}`),
      )
      .filter((entry) => /KEY|SECRET|TOKEN/.test(entry));

    expect(names).toEqual([]);
  });

  it('żaden plik w repozytorium nie zawiera klucza Claude', () => {
    const violations = tracked
      .filter((file) => file.text.includes(keyPrefix))
      .map((file) => file.path);

    expect(violations).toEqual([]);
  });

  it('sprawdza niepustą listę plików, żeby reguły nie przechodziły na pusto', () => {
    expect(tracked.map((file) => file.path)).toEqual(
      expect.arrayContaining(['AGENTS.md', 'worker/wrangler.jsonc', 'web/src/App.tsx']),
    );
  });
});

describe('9. Polskie komunikaty są tylko we frontendzie', () => {
  it('worker i shared nie mają polskich znaków w kodzie (komentarze i testy pomijamy)', () => {
    const backend = [...under(production, 'worker/src/'), ...under(production, 'shared/src/')];

    const violations = backend
      .filter((source) => /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(stripComments(source.text)))
      .map((source) => source.path);

    expect(violations).toEqual([]);
  });
});
