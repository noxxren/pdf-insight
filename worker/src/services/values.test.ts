import type { ModelOutput } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';
import { modelOutput } from '../testing/fixtures';
import { cleanValues } from './values';

function withChanges(
  changes: Partial<ModelOutput>,
  document: Partial<ModelOutput['document']> = {},
) {
  return { ...modelOutput, ...changes, document: { ...modelOutput.document, ...document } };
}

describe('cleanValues', () => {
  it('zostawia poprawne wartości bez błędów', () => {
    expect(cleanValues(modelOutput)).toEqual({
      language: 'pl',
      date: '2026-03-12',
      amounts: modelOutput.amounts,
      dates: modelOutput.dates,
      errors: [],
    });
  });

  it('przyjmuje brak daty', () => {
    expect(cleanValues(withChanges({}, { date: null }))).toMatchObject({ date: null, errors: [] });
  });

  it('zamienia nieistniejącą datę dokumentu na null i zapisuje błąd', () => {
    const values = cleanValues(withChanges({}, { date: '2026-02-30' }));

    expect(values.date).toBeNull();
    expect(values.errors).toEqual([{ code: 'INVALID_VALUE', field: 'document.date' }]);
  });

  it('poprawia wielkość liter w języku', () => {
    expect(cleanValues(withChanges({}, { language: ' PL ' })).language).toBe('pl');
  });

  it.each(['pol', 'p', 'pl-PL', ''])('zamienia język "%s" na null i zapisuje błąd', (language) => {
    const values = cleanValues(withChanges({}, { language }));

    expect(values.language).toBeNull();
    expect(values.errors).toEqual([{ code: 'INVALID_VALUE', field: 'document.language' }]);
  });

  it('poprawia wielkość liter w walucie', () => {
    const amounts = [{ value: 10, currency: ' eur ', context: 'Opłata' }];

    expect(cleanValues(withChanges({ amounts })).amounts).toEqual([
      { value: 10, currency: 'EUR', context: 'Opłata' },
    ]);
  });

  it('zaokrągla wartość kwoty do groszy', () => {
    const amounts = [{ value: 68080.499999, currency: 'PLN', context: 'Zaliczka' }];

    expect(cleanValues(withChanges({ amounts })).amounts[0]?.value).toBe(68080.5);
  });

  it('usuwa kwotę z nieznaną walutą i wskazuje jej miejsce na liście', () => {
    const amounts = [
      { value: 1, currency: 'PLN', context: 'Dobra' },
      { value: 2, currency: 'ZŁ', context: 'Zła' },
      { value: 3, currency: 'USD', context: 'Dobra' },
    ];
    const values = cleanValues(withChanges({ amounts }));

    expect(values.amounts.map((amount) => amount.currency)).toEqual(['PLN', 'USD']);
    expect(values.errors).toEqual([{ code: 'INVALID_VALUE', field: 'amounts[1].currency' }]);
  });

  it('usuwa pozycję z datą spoza kalendarza', () => {
    const dates = [
      { date: '2026-04-01', context: 'Start' },
      { date: '2026-13-01', context: 'Zła' },
    ];
    const values = cleanValues(withChanges({ dates }));

    expect(values.dates).toEqual([{ date: '2026-04-01', context: 'Start' }]);
    expect(values.errors).toEqual([{ code: 'INVALID_VALUE', field: 'dates[1].date' }]);
  });

  it('zbiera wszystkie błędy naraz', () => {
    const values = cleanValues(
      withChanges(
        { dates: [{ date: 'jutro', context: 'x' }] },
        { date: 'wczoraj', language: '??' },
      ),
    );

    expect(values.errors.map((error) => error.field)).toEqual([
      'document.language',
      'document.date',
      'dates[0].date',
    ]);
  });
});
