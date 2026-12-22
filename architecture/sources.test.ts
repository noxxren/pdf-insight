import { describe, expect, it } from 'vitest';
import { importsOf, isTestFile, readSources, resolveImport, stripComments } from './sources';

describe('importsOf', () => {
  it('znajduje każdy rodzaj importu', () => {
    const text = `
      import { a } from './a';
      import type { B } from "../b";
      import * as c from 'c-package';
      import d, { e } from '@scope/pkg/sub';
      import './style.css';
      export * from './reexport';
      export { f } from './f';
      const lazy = await import('./lazy');
    `;

    expect(importsOf(text).sort()).toEqual(
      [
        './a',
        '../b',
        'c-package',
        '@scope/pkg/sub',
        './style.css',
        './reexport',
        './f',
        './lazy',
      ].sort(),
    );
  });

  it('znajduje import rozłożony na kilka linii', () => {
    const text = `import {\n  one,\n  two,\n} from '../multi';`;

    expect(importsOf(text)).toEqual(['../multi']);
  });

  it('ignoruje importy w komentarzach', () => {
    const text = `// import { x } from './zakomentowany';\n/* import y from './blokowy'; */\nimport z from './prawdziwy';`;

    expect(importsOf(text)).toEqual(['./prawdziwy']);
  });

  it('nie bierze zwykłego tekstu ze słowem from za import', () => {
    expect(importsOf(`const message = 'copied from clipboard';`)).toEqual([]);
  });
});

describe('stripComments', () => {
  it('usuwa komentarze, ale nie adresy w tekście', () => {
    const code = stripComments(
      `const url = 'https://example.com'; // opis\n/* blok */ const x = 1;`,
    );

    expect(code).toContain('https://example.com');
    expect(code).not.toContain('opis');
    expect(code).not.toContain('blok');
  });
});

describe('resolveImport', () => {
  it('zamienia import względny na ścieżkę względem repo', () => {
    expect(resolveImport('web/src/components/Dropzone.tsx', '../api/client')).toBe(
      'web/src/api/client',
    );
    expect(resolveImport('worker/src/index.ts', './routes/analyze')).toBe(
      'worker/src/routes/analyze',
    );
  });

  it('zostawia nazwy pakietów bez zmian', () => {
    expect(resolveImport('web/src/App.tsx', 'react')).toBe('react');
  });
});

describe('isTestFile', () => {
  it.each(['web/src/App.test.tsx', 'worker/src/testing/fixtures.ts'])(
    'uznaje %s za plik testowy',
    (path) => {
      expect(isTestFile(path)).toBe(true);
    },
  );

  it('nie uznaje kodu aplikacji za testowy', () => {
    expect(isTestFile('web/src/App.tsx')).toBe(false);
  });
});

describe('readSources', () => {
  it('czyta pliki z całego repozytorium, żeby reguły nie sprawdzały pustki', () => {
    const paths = readSources('web/src', 'worker/src', 'shared/src').map((source) => source.path);

    expect(paths).toEqual(
      expect.arrayContaining([
        'web/src/App.tsx',
        'web/src/lib/readPdf.ts',
        'worker/src/index.ts',
        'worker/src/services/analysisService.ts',
        'shared/src/schema.ts',
      ]),
    );
    expect(paths.length).toBeGreaterThan(30);
  });
});
