import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Sprawdza kontrast kolorów z web/src/index.css w obu motywach według WCAG 2.2.
const css = readFileSync(fileURLToPath(new URL('../web/src/index.css', import.meta.url)), 'utf8');

type Tokens = Record<string, string>;

/** Zmienne kolorów z jednego bloku, np. ":root" albo "[data-theme='dark']". */
function tokensOf(selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, value]) => [name, value]),
  );
}

const light = tokensOf(':root');
const dark = { ...light, ...tokensOf("[data-theme='dark']") };

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [lighter = 0, darker = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

// [tekst, tło, minimalny stosunek]. Tekst potrzebuje 4,5, a elementy graficzne (obrys, kropka) 3.
const AA_TEXT = 4.5;
const AA_GRAPHIC = 3;
const PAIRS: [string, string, number][] = [
  ['text', 'tile', AA_TEXT],
  ['muted', 'tile', AA_TEXT],
  ['link', 'tile', AA_TEXT],
  ['text', 'bg', AA_TEXT],
  ['muted', 'bg', AA_TEXT],
  ['text', 'tint', AA_TEXT],
  ['muted', 'tint', AA_TEXT],
  ['link', 'tint', AA_TEXT],
  ['warning-text', 'tint', AA_TEXT],
  ['error-text', 'tint', AA_TEXT],
  ['error-text', 'tile', AA_TEXT],
  ['button-text', 'button-bg', AA_TEXT],
  ['tooltip-text', 'tooltip-bg', AA_TEXT],
  ['focus', 'tile', AA_GRAPHIC],
  ['focus', 'bg', AA_GRAPHIC],
  ['button-bg', 'tile', AA_GRAPHIC],
  ['warning-bar', 'tint', AA_GRAPHIC],
  ['error-bar', 'tint', AA_GRAPHIC],
  ['error-bar', 'tile', AA_GRAPHIC],
  ['muted', 'tile', AA_GRAPHIC],
];

describe.each([
  ['jasny', light],
  ['ciemny', dark],
])('kontrast w motywie %s', (_theme, tokens) => {
  it.each(PAIRS)('%s na %s ma co najmniej %f:1', (foreground, background, minimum) => {
    const fg = tokens[foreground];
    const bg = tokens[background];
    expect(fg, `brak zmiennej --${foreground}`).toBeDefined();
    expect(bg, `brak zmiennej --${background}`).toBeDefined();

    expect(contrast(fg as string, bg as string)).toBeGreaterThanOrEqual(minimum);
  });
});

describe.each([
  ['jasny', light],
  ['ciemny', dark],
])('kropki stanu API w motywie %s', (_theme, tokens) => {
  // Kropka jest widoczna, gdy jej kolor albo obrys odcina się od tła co najmniej 3:1.
  it.each(['dot-ok', 'dot-limit', 'dot-error'])('%s jest widoczna na tle strony', (dot) => {
    const fill = tokens[dot] as string;
    const ring = tokens['dot-ring'] as string;
    const bg = tokens['bg'] as string;
    const visible = Math.max(
      contrast(fill, bg),
      Math.min(contrast(ring, bg), contrast(ring, fill)),
    );

    expect(visible).toBeGreaterThanOrEqual(AA_GRAPHIC);
  });

  it('trzy kolory kropki różnią się od siebie', () => {
    expect(new Set([tokens['dot-ok'], tokens['dot-limit'], tokens['dot-error']]).size).toBe(3);
  });
});

describe('kolory kafelków', () => {
  it('w jasnym motywie kafelek jest biały, a tekst czarny lub prawie czarny', () => {
    expect(light['tile']).toBe('#ffffff');
    expect(luminance(light['text'] as string)).toBeLessThan(0.02);
  });

  it('tło strony jest szare w obu motywach', () => {
    for (const tokens of [light, dark]) {
      const hex = tokens['bg'] as string;
      const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
      expect(
        Math.max(r ?? 0, g ?? 0, b ?? 0) - Math.min(r ?? 0, g ?? 0, b ?? 0),
      ).toBeLessThanOrEqual(12);
    }
  });

  it('oba motywy mają ten sam zestaw zmiennych kolorów', () => {
    expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
  });
});

describe('helper kontrastu', () => {
  it('czarny na białym daje 21:1', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });

  it('ten sam kolor daje 1:1', () => {
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 5);
  });
});
