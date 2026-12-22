import { analysisResultSchema, type AnalysisResult } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';
import { browserWarnings, buildFinalResult, mergeWarnings } from './finalResult';
import type { PdfDocument } from './readPdf';

const pdf: PdfDocument = {
  fileName: 'umowa.pdf',
  pages: ['a', 'b'],
  pagesWithoutText: [],
  layout: [[], []],
};

const result: AnalysisResult = {
  document: {
    fileName: 'umowa.pdf',
    pages: 2,
    language: 'pl',
    type: 'umowa',
    title: null,
    date: null,
  },
  summary: 'Krótkie podsumowanie.',
  keyPoints: ['Pierwszy', 'Drugi', 'Trzeci'],
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
  warnings: [],
  errors: [],
};

describe('browserWarnings', () => {
  it('nie ostrzega, gdy wszystko jest w porządku', () => {
    expect(browserWarnings(pdf, { pages: [], failed: false })).toEqual([]);
  });

  it('nie ostrzega, dopóki sprawdzanie ukrytego tekstu trwa', () => {
    expect(browserWarnings(pdf, null)).toEqual([]);
  });

  it('ostrzega o stronach bez tekstu', () => {
    expect(browserWarnings({ ...pdf, pagesWithoutText: [2, 11] }, null)).toEqual([
      { code: 'PAGES_WITHOUT_TEXT', detail: '2, 11' },
    ]);
  });

  it('ostrzega o stronach z tekstem niewidocznym dla człowieka', () => {
    expect(browserWarnings(pdf, { pages: [4, 7], failed: false })).toEqual([
      { code: 'HIDDEN_TEXT', detail: '4, 7' },
    ]);
  });

  it('ostrzega, gdy nie udało się sprawdzić, i nadal podaje znalezione strony', () => {
    expect(
      browserWarnings(pdf, { pages: [4], failed: true }).map((warning) => warning.code),
    ).toEqual(['HIDDEN_TEXT', 'HIDDEN_TEXT_UNCHECKED']);
  });
});

describe('mergeWarnings', () => {
  it('łączy ostrzeżenia Workera i przeglądarki w stałej kolejności', () => {
    const merged = mergeWarnings(
      [
        { code: 'AMOUNT_NOT_IN_TEXT', detail: '1 PLN' },
        { code: 'EMBEDDED_INSTRUCTION', detail: null },
      ],
      [{ code: 'HIDDEN_TEXT', detail: '4' }],
    );

    expect(merged.map((warning) => warning.code)).toEqual([
      'EMBEDDED_INSTRUCTION',
      'HIDDEN_TEXT',
      'AMOUNT_NOT_IN_TEXT',
    ]);
  });

  it('nie powtarza ostrzeżenia, które zna i Worker, i przeglądarka, a wygrywa Worker', () => {
    const merged = mergeWarnings(
      [{ code: 'PAGES_WITHOUT_TEXT', detail: '11' }],
      [{ code: 'PAGES_WITHOUT_TEXT', detail: '11, 12' }],
    );

    expect(merged).toEqual([{ code: 'PAGES_WITHOUT_TEXT', detail: '11' }]);
  });

  it('nie zmienia przekazanych list', () => {
    const fromWorker = [{ code: 'INVISIBLE_CHARACTERS', detail: '3' }] as const;

    mergeWarnings([...fromWorker], [{ code: 'HIDDEN_TEXT', detail: '4' }]);

    expect(fromWorker).toHaveLength(1);
  });
});

describe('buildFinalResult', () => {
  it('dokłada ostrzeżenia przeglądarki do wyniku Workera', () => {
    const final = buildFinalResult(
      result,
      { ...pdf, pagesWithoutText: [2] },
      { pages: [1], failed: false },
    );

    expect(final.warnings.map((warning) => warning.code)).toEqual([
      'HIDDEN_TEXT',
      'PAGES_WITHOUT_TEXT',
    ]);
  });

  it('zostawia resztę wyniku bez zmian', () => {
    const final = buildFinalResult(result, pdf, { pages: [], failed: false });

    expect(final).toEqual(result);
  });

  it('zwraca wynik zgodny ze schematem, także gdy sprawdzanie się nie udało', () => {
    const final = buildFinalResult(result, pdf, { pages: [], failed: true });

    expect(analysisResultSchema.safeParse(final).success).toBe(true);
    expect(final.warnings).toEqual([{ code: 'HIDDEN_TEXT_UNCHECKED', detail: null }]);
  });

  it('nie zmienia oryginalnego wyniku', () => {
    buildFinalResult(result, pdf, { pages: [3], failed: false });

    expect(result.warnings).toEqual([]);
  });
});
