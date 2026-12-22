import { AppError } from './errors';
import { hasHiddenText, type TextPiece } from './hiddenText';
import { buildBlocks, type Block, type LayoutItem } from './layout';

export type PdfDocument = {
  fileName: string;
  /** Tekst kolejnych stron. Strona 1 ma indeks 0. */
  pages: string[];
  /** Numery stron bez tekstu, liczone od 1. */
  pagesWithoutText: number[];
  /** Te same strony podzielone na akapity, nagłówki, listy i tabele, do wyświetlenia człowiekowi. */
  layout: Block[][];
};

/** Wynik sprawdzania, czy w pliku jest tekst, którego człowiek nie zobaczy po jego otwarciu. */
export type HiddenTextCheck = {
  /** Numery stron z takim tekstem, liczone od 1. */
  pages: number[];
  /** Prawda, gdy przynajmniej jednej strony nie udało się sprawdzić. Brak ostrzeżeń nie jest wtedy dowodem. */
  failed: boolean;
};

export type ReadResult = {
  document: PdfDocument;
  /**
   * Sprawdzenie wymaga narysowania stron, więc trwa kilka sekund i działa już po pokazaniu tekstu.
   * Ta obietnica nigdy się nie odrzuca: błąd kończy się wynikiem z `failed: true`.
   */
  hiddenText: Promise<HiddenTextCheck>;
};

type Pdfjs = Awaited<ReturnType<typeof loadPdfjs>>;
type Pdf = Awaited<ReturnType<Pdfjs['getDocument']>['promise']>;
type Page = Awaited<ReturnType<Pdf['getPage']>>;

export function findPagesWithoutText(pages: string[]): number[] {
  return pages.flatMap((text, index) => (text.trim() === '' ? [index + 1] : []));
}

export async function readPdf(file: File): Promise<ReadResult> {
  const pdfjs = await loadPdfjs();
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });

  try {
    const pdf = await loadingTask.promise;
    const { pages, layout } = await readPages(pdf);
    const pagesWithoutText = findPagesWithoutText(pages);
    if (pagesWithoutText.length === pages.length) throw new AppError('NO_TEXT');

    // Plik zostaje otwarty, dopóki trwa sprawdzanie stron. Dopiero potem zwalniamy pamięć i wątek pdf.js.
    const hiddenText = findHiddenText(pdf, pages)
      .catch((): HiddenTextCheck => ({ pages: [], failed: true }))
      .finally(() => loadingTask.destroy().catch(() => undefined));

    return { document: { fileName: file.name, pages, pagesWithoutText, layout }, hiddenText };
  } catch (error) {
    await loadingTask.destroy().catch(() => undefined);
    if (error instanceof pdfjs.PasswordException) throw new AppError('PASSWORD_PROTECTED');
    if (error instanceof pdfjs.InvalidPDFException) throw new AppError('DAMAGED_PDF');
    throw error;
  }
}

async function readPages(pdf: Pdf): Promise<{ pages: string[]; layout: Block[][] }> {
  const pages: string[] = [];
  const layout: Block[][] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const { items } = await page.getTextContent();
    // Część elementów to znaczniki bez tekstu, dlatego sprawdzamy pole "str".
    const parts = items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''));
    pages.push(parts.join(''));

    const { width, height } = page.getViewport({ scale: 1 });
    const pieces: LayoutItem[] = items.filter((item) => 'str' in item && 'transform' in item);
    layout.push(buildBlocks(pieces, width, height));
  }

  return { pages, layout };
}

/** Strony bez tekstu pomijamy: nie ma na nich czego ukrywać, a rysowanie jest najdroższą częścią. */
async function findHiddenText(pdf: Pdf, pages: string[]): Promise<HiddenTextCheck> {
  const hidden: number[] = [];
  let failed = false;

  for (const [index, text] of pages.entries()) {
    if (text.trim() === '') continue;

    const page = await pdf.getPage(index + 1);
    try {
      if (await pageHasHiddenText(page)) hidden.push(index + 1);
    } catch {
      failed = true;
    }
    page.cleanup();
  }

  return { pages: hidden, failed };
}

/** Rysuje stronę i sprawdza, czy pod tekstem widać jakikolwiek kontrast. Rzuca, gdy nie da się jej narysować. */
async function pageHasHiddenText(page: Page): Promise<boolean> {
  const viewport = page.getViewport({ scale: 1 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Przeglądarka nie udostępnia płótna');

  await page.render({ canvas, viewport, background: '#ffffff' }).promise;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { items } = await page.getTextContent();
  const pieces: TextPiece[] = items.filter((item) => 'str' in item && 'transform' in item);
  return hasHiddenText(pieces, viewport.transform, pixels);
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
