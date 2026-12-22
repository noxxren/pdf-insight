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
