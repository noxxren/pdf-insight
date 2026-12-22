import { describe, expect, it } from 'vitest';
import { formatAmount, formatDate } from './format';

// Intl używa twardych spacji, więc w testach zamieniamy je na zwykłe.
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

describe('formatAmount', () => {
  it.each([
    [184500, 'PLN', '184 500,00 zł'],
    [8600, 'EUR', '8600,00 €'], // w języku polskim czterocyfrowych liczb nie grupuje się
    [0.5, 'PLN', '0,50 zł'],
    [68080.5, 'PLN', '68 080,50 zł'],
  ])('zapisuje %f %s jako "%s"', (value, currency, expected) => {
    expect(plain(formatAmount(value, currency))).toBe(expected);
  });

  it('zapisuje kwotę w dolarach z kodem lub symbolem waluty', () => {
    expect(plain(formatAmount(890, 'USD'))).toMatch(/890,00/);
  });

  it('opisuje kwotę kodem, gdy przeglądarka nie zna waluty', () => {
    expect(formatAmount(10, 'zł')).toBe('10 zł');
  });
});

describe('formatDate', () => {
  it.each([
    ['2026-03-12', '12 marca 2026'],
    ['2027-01-01', '1 stycznia 2027'],
    ['2026-12-31', '31 grudnia 2026'],
  ])('zapisuje %s jako "%s"', (iso, expected) => {
    expect(plain(formatDate(iso))).toBe(expected);
  });

  it.each(['wczoraj', '', '2026-13', '12.03.2026'])(
    'zostawia zły zapis "%s" bez zmian',
    (value) => {
      expect(formatDate(value)).toBe(value);
    },
  );
});
