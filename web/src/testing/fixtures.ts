import type { AnalysisResult } from '@pdf-insight/shared';
import type { PdfDocument, ReadResult } from '../lib/readPdf';

export const pdfDocument: PdfDocument = {
  fileName: 'umowa.pdf',
  pages: ['Umowa ramowa nr 14/2026', '', 'Załącznik: opłata 12 300 zł'],
  pagesWithoutText: [2],
  layout: [
    [
      { kind: 'heading', text: '§ 1. Przedmiot umowy' },
      { kind: 'paragraph', text: 'Umowa ramowa nr 14/2026' },
    ],
    [],
    [{ kind: 'item', text: '1. Załącznik: opłata 12 300 zł' }],
  ],
};

export function pdfFile(name = 'umowa.pdf', content = '%PDF-1.7 treść'): File {
  return new File([content], name, { type: 'application/pdf' });
}

/** Wynik czytania pliku. Ukryty tekst można podać od razu albo jako obietnicę, którą test sam rozstrzygnie. */
export function readResult(
  hiddenTextPages: number[] | Promise<number[]> = [],
  failed = false,
): ReadResult {
  const hiddenText = Promise.resolve(hiddenTextPages).then((pages) => ({ pages, failed }));
  return { document: pdfDocument, hiddenText };
}

/** Przykładowy wynik analizy z Workera, z każdą sekcją wypełnioną. */
export const analysisResult: AnalysisResult = {
  document: {
    fileName: 'umowa.pdf',
    pages: 3,
    language: 'pl',
    type: 'umowa',
    title: 'Umowa ramowa nr 14/2026',
    date: '2026-03-12',
  },
  summary:
    'Umowa o wdrożenie systemu CRM zawarta w Gdańsku. Wynagrodzenie wynosi 184 500 zł netto.',
  keyPoints: ['Wdrożenie w pięciu etapach', 'Abonament miesięczny', 'Kary umowne do 20%'],
  entities: { organizations: ['Nordwave Logistics sp. z o.o.'], people: ['Julia Mazur'] },
  amounts: [{ value: 184500, currency: 'PLN', context: 'wynagrodzenie za wdrożenie, netto' }],
  dates: [{ date: '2026-04-01', context: 'początek umowy' }],
  keywords: ['CRM', 'SaaS'],
  warnings: [{ code: 'PAGES_WITHOUT_TEXT', detail: '2' }],
  errors: [],
};
