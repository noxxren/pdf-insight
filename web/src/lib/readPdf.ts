import { AppError } from './errors';

export type PdfDocument = {
  fileName: string;
  /** Tekst kolejnych stron. Strona 1 ma indeks 0. */
  pages: string[];
  /** Numery stron bez tekstu, liczone od 1. */
  pagesWithoutText: number[];
};

export function findPagesWithoutText(pages: string[]): number[] {
  return pages.flatMap((text, index) => (text.trim() === '' ? [index + 1] : []));
}

export async function readPdf(file: File): Promise<PdfDocument> {
  const pages = await readPages(file);
  const pagesWithoutText = findPagesWithoutText(pages);
  if (pagesWithoutText.length === pages.length) throw new AppError('NO_TEXT');

  return { fileName: file.name, pages, pagesWithoutText };
}

async function readPages(file: File): Promise<string[]> {
  const pdfjs = await loadPdfjs();
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });

  try {
    const pdf = await loadingTask.promise;
    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const { items } = await page.getTextContent();
      // Część elementów to znaczniki bez tekstu, dlatego sprawdzamy pole "str".
      const parts = items.map((item) =>
        'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '',
      );
      pages.push(parts.join(''));
    }

    return pages;
  } catch (error) {
    if (error instanceof pdfjs.PasswordException) throw new AppError('PASSWORD_PROTECTED');
    if (error instanceof pdfjs.InvalidPDFException) throw new AppError('DAMAGED_PDF');
    throw error;
  } finally {
    // Zwalnia pamięć i zamyka wątek, w którym pdf.js czytał plik.
    await loadingTask.destroy();
  }
}

/** Pobiera pdf.js dopiero przy pierwszym pliku, bo to duża biblioteka. */
async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}
