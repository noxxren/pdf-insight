import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', 'coverage', '.wrangler', '.git']);

export type Source = { path: string; text: string };

function walk(directory: string): string[] {
  return readdirSync(`${ROOT}${directory}`, { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return SKIPPED_DIRECTORIES.has(entry.name) ? [] : walk(path);
    return [path];
  });
}

/** Wszystkie pliki z kodem TypeScript w podanych folderach, ze ścieżkami względem repo. */
export function readSources(...directories: string[]): Source[] {
  return directories
    .flatMap(walk)
    .filter((path) => /\.tsx?$/.test(path))
    .map((path) => ({ path, text: readFileSync(`${ROOT}${path}`, 'utf8') }));
}

/** Pliki śledzone przez Git, czyli te, które trafiają do repozytorium. Pomija pliki binarne. */
export function readTrackedTextFiles(): Source[] {
  const listed = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' });
  return listed
    .split('\n')
    .filter((path) => path !== '' && !/\.(png|jpe?g|ico|pdf|woff2?)$/.test(path))
    .map((path) => ({ path, text: readFileSync(`${ROOT}${path}`, 'utf8') }));
}

/** Testy i pliki pomocnicze testów nie są kodem aplikacji, więc część reguł ich nie dotyczy. */
export function isTestFile(path: string): boolean {
  return /\.test\.tsx?$/.test(path) || path.includes('/testing/');
}

export function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const IMPORT_PATTERNS = [
  /\b(?:import|export)\b[^;'"`]*?\bfrom\s*['"]([^'"]+)['"]/g, // import x from 'y', export * from 'y'
  /\bimport\s*['"]([^'"]+)['"]/g, // import './style.css'
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g, // import('y')
];

/** Wszystkie moduły, które plik importuje, dokładnie tak, jak zapisano je w kodzie. */
export function importsOf(text: string): string[] {
  const code = stripComments(text);
  return IMPORT_PATTERNS.flatMap((pattern) =>
    [...code.matchAll(pattern)].map((match) => match[1] ?? ''),
  );
}

/** Zamienia import względny na ścieżkę względem repo, np. "../api/client" na "web/src/api/client". */
export function resolveImport(fromPath: string, specifier: string): string {
  if (!specifier.startsWith('.')) return specifier;
  return posix.normalize(posix.join(posix.dirname(fromPath), specifier));
}
