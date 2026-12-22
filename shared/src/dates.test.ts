import { describe, expect, it } from 'vitest';
import { isRealDate } from './dates';

describe('isRealDate', () => {
  it.each(['2026-03-12', '2024-02-29', '2026-12-31'])('przyjmuje %s', (value) => {
    expect(isRealDate(value)).toBe(true);
  });

  it.each([
    ['nieistniejący dzień', '2026-02-30'],
    ['29 lutego w roku niewysokosnym', '2026-02-29'],
    ['miesiąc 13', '2026-13-01'],
    ['dzień 0', '2026-03-00'],
    ['zły format', '12.03.2026'],
    ['sama data z godziną', '2026-03-12T10:00:00Z'],
    ['pusty tekst', ''],
  ])('odrzuca: %s', (_name, value) => {
    expect(isRealDate(value)).toBe(false);
  });
});
