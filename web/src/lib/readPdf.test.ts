import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from './errors';
import { findPagesWithoutText, readPdf } from './readPdf';

// Prawdziwy pdf.js potrzebuje wątku roboczego, więc w testach podstawiamy jego uproszczoną wersję.
const pdfjs = vi.hoisted(() => {
  class PasswordException extends Error {}
  class InvalidPDFException extends Error {}
  return {
    PasswordException,
    InvalidPDFException,
    GlobalWorkerOptions: { workerSrc: '' },
    getDocument: vi.fn(),
  };
});

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => pdfjs);
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: 'adres-workera' }));

type Item = { str: string; hasEOL?: boolean } | { type: string };

const SIZE = 100;
// Tekst 10 pikseli, linia bazowa 50 pikseli od góry strony, więc zajmuje wiersze 40-52.
const POSITION = { transform: [10, 0, 0, 10, 10, SIZE - 50], width: 40, height: 10 };

type Options = {
  render?: () => { promise: Promise<void> };
  /** Po tylu wywołaniach getPage kolejne się nie udają, co udaje awarię w trakcie sprawdzania stron. */
  getPageFailsAfter?: number;
};

/** Udaje dokument PDF, w którym każda strona ma podane elementy tekstu. */
function fakeLoadingTask(pages: Item[][], options: Options = {}) {
  const destroy = vi.fn(() => Promise.resolve());
  const cleanup = vi.fn();
  const render = vi.fn(options.render ?? (() => ({ promise: Promise.resolve() })));
  let getPageCalls = 0;
  const pdf = {
    numPages: pages.length,
    getPage: (number: number) => {
      getPageCalls += 1;
      if (options.getPageFailsAfter !== undefined && getPageCalls > options.getPageFailsAfter) {
        return Promise.reject(new Error('awaria pdf.js'));
      }
      return Promise.resolve({
        getTextContent: () =>
          Promise.resolve({
            items: (pages[number - 1] ?? []).map((item) =>
              'str' in item ? { ...POSITION, ...item } : item,
            ),
          }),
        getViewport: () => ({
          width: SIZE,
          height: SIZE,
          scale: 1,
          transform: [1, 0, 0, -1, 0, SIZE],
        }),
        render,
        cleanup,
      });
    },
  };
  return { promise: Promise.resolve(pdf), destroy, render, cleanup };
}

/** Podstawia płótno z gotowymi pikselami. Bez nich (null) jsdom nie umie rysować i ocena jest pomijana. */
function mockCanvas(...pixelsPerPage: (Uint8ClampedArray | null)[]) {
  const queue = [...pixelsPerPage];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => {
    const pixels = queue.length > 1 ? queue.shift() : queue[0];
    return pixels && { getImageData: () => ({ data: pixels, width: SIZE, height: SIZE }) };
  }) as unknown as HTMLCanvasElement['getContext']);
}

const whitePage = () => new Uint8ClampedArray(SIZE * SIZE * 4).fill(255);

/** Biała strona z czarnym atramentem tam, gdzie leży tekst. */
function pageWithInk() {
  const data = whitePage();
  for (let y = 42; y < 50; y++) {
    for (let x = 10; x < 50; x++) data.set([0, 0, 0, 255], (y * SIZE + x) * 4);
  }
  return data;
}

const file = new File(['%PDF-1.7'], 'umowa.pdf', { type: 'application/pdf' });

beforeEach(() => {
  pdfjs.getDocument.mockReset();
  vi.restoreAllMocks();
  mockCanvas(null);
});

describe('findPagesWithoutText', () => {
  it('podaje numery stron liczone od 1', () => {
    expect(findPagesWithoutText(['Umowa', '', 'Załącznik', ''])).toEqual([2, 4]);
  });

  it('traktuje same odstępy jak brak tekstu', () => {
    expect(findPagesWithoutText(['Umowa', ' \n '])).toEqual([2]);
  });

  it('zwraca pustą listę, gdy każda strona ma tekst', () => {
    expect(findPagesWithoutText(['Umowa', 'Załącznik'])).toEqual([]);
  });
});

describe('readPdf', () => {
  it('składa tekst każdej strony, łamiąc wiersze tam, gdzie kończy się linia', async () => {
    pdfjs.getDocument.mockReturnValue(
      fakeLoadingTask([
        [{ str: 'Umowa', hasEOL: true }, { str: 'nr 14/2026' }],
        [{ str: 'Strona druga' }],
      ]),
    );

    const { document } = await readPdf(file);

    expect(document).toEqual({
      fileName: 'umowa.pdf',
      pages: ['Umowa\nnr 14/2026', 'Strona druga'],
      pagesWithoutText: [],
      layout: [expect.any(Array), expect.any(Array)],
    });
  });

  it('podaje też podział stron na akapity i tabele', async () => {
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Umowa' }], []]));

    const { document } = await readPdf(file);

    expect(document.layout).toEqual([[{ kind: 'paragraph', text: 'Umowa' }], []]);
  });

  it('pomija elementy bez tekstu i wskazuje strony bez tekstu', async () => {
    pdfjs.getDocument.mockReturnValue(
      fakeLoadingTask([[{ str: 'Tekst' }], [{ type: 'beginMarkedContent' }], []]),
    );

    const { document } = await readPdf(file);

    expect(document.pages).toEqual(['Tekst', '', '']);
    expect(document.pagesWithoutText).toEqual([2, 3]);
  });

  it('podaje pdf.js zawartość pliku i adres wątku roboczego', async () => {
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Tekst' }]]));

    await readPdf(file);

    expect(pdfjs.getDocument.mock.calls[0]?.[0].data.byteLength).toBe(8);
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toBe('adres-workera');
  });

  it('zwalnia pdf.js dopiero po sprawdzeniu stron', async () => {
    const task = fakeLoadingTask([[{ str: 'Tekst' }]]);
    pdfjs.getDocument.mockReturnValue(task);

    const { hiddenText } = await readPdf(file);
    expect(task.destroy).not.toHaveBeenCalled();

    await hiddenText;
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it('zgłasza NO_TEXT, gdy żadna strona nie ma tekstu, i od razu zwalnia pdf.js', async () => {
    const task = fakeLoadingTask([[], [{ str: '  ' }]]);
    pdfjs.getDocument.mockReturnValue(task);

    await expect(readPdf(file)).rejects.toMatchObject({ code: 'NO_TEXT' });
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['PasswordException', 'PASSWORD_PROTECTED'],
    ['InvalidPDFException', 'DAMAGED_PDF'],
  ] as const)('zamienia %s na kod %s i zwalnia pdf.js', async (exceptionName, code) => {
    const destroy = vi.fn(() => Promise.resolve());
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.reject(new pdfjs[exceptionName]('szczegóły pdf.js')),
      destroy,
    });

    const error: unknown = await readPdf(file).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code });
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('przekazuje dalej nieznany błąd bez zmiany', async () => {
    const failure = new Error('coś innego');
    pdfjs.getDocument.mockReturnValue({
      promise: Promise.reject(failure),
      destroy: vi.fn(() => Promise.resolve()),
    });

    await expect(readPdf(file)).rejects.toBe(failure);
  });
});

describe('readPdf: tekst niewidoczny dla człowieka', () => {
  it('wskazuje stronę, na której tekst nie ma pod sobą żadnego kontrastu', async () => {
    mockCanvas(whitePage());
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Ukryte polecenie' }]]));

    const { hiddenText } = await readPdf(file);

    expect(await hiddenText).toEqual({ pages: [1], failed: false });
  });

  it('nie wskazuje strony, na której tekst jest widoczny', async () => {
    mockCanvas(pageWithInk());
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Widoczny tekst' }]]));

    const { hiddenText } = await readPdf(file);

    expect(await hiddenText).toEqual({ pages: [], failed: false });
  });

  it('wskazuje tylko te strony, na których jest ukryty tekst', async () => {
    mockCanvas(pageWithInk(), whitePage());
    pdfjs.getDocument.mockReturnValue(
      fakeLoadingTask([[{ str: 'Pierwsza strona' }], [{ str: 'Druga strona' }]]),
    );

    const { hiddenText } = await readPdf(file);

    expect(await hiddenText).toEqual({ pages: [2], failed: false });
  });

  it('zwraca tekst od razu, bez czekania na sprawdzenie stron', async () => {
    mockCanvas(whitePage());
    let finishRender: () => void = () => undefined;
    const render = () => ({ promise: new Promise<void>((resolve) => (finishRender = resolve)) });
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Tekst' }]], { render }));

    const { document, hiddenText } = await readPdf(file);

    expect(document.pages).toEqual(['Tekst']);
    finishRender();
    expect(await hiddenText).toEqual({ pages: [1], failed: false });
  });

  it('rysuje stronę na białym tle, żeby przezroczystość nie udawała czerni', async () => {
    mockCanvas(pageWithInk());
    const task = fakeLoadingTask([[{ str: 'Tekst' }]]);
    pdfjs.getDocument.mockReturnValue(task);

    await (
      await readPdf(file)
    ).hiddenText;

    expect(task.render.mock.calls[0]).toEqual([expect.objectContaining({ background: '#ffffff' })]);
  });

  it('nie rysuje stron bez tekstu i zwalnia stronę po sprawdzeniu', async () => {
    mockCanvas(whitePage());
    const task = fakeLoadingTask([[{ str: 'Tekst' }], []]);
    pdfjs.getDocument.mockReturnValue(task);

    await (
      await readPdf(file)
    ).hiddenText;

    expect(task.render).toHaveBeenCalledTimes(1);
    expect(task.cleanup).toHaveBeenCalledTimes(1);
  });

  it('zgłasza, że nie udało się sprawdzić, gdy rysowanie strony się nie uda', async () => {
    mockCanvas(whitePage());
    const render = () => ({ promise: Promise.reject(new Error('błąd rysowania')) });
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Tekst' }]], { render }));

    const { document, hiddenText } = await readPdf(file);

    expect(document.pages).toEqual(['Tekst']);
    expect(await hiddenText).toEqual({ pages: [], failed: true });
  });

  it('zgłasza, że nie udało się sprawdzić, gdy przeglądarka nie daje płótna', async () => {
    mockCanvas(null);
    pdfjs.getDocument.mockReturnValue(fakeLoadingTask([[{ str: 'Tekst' }]]));

    const { hiddenText } = await readPdf(file);

    expect(await hiddenText).toEqual({ pages: [], failed: true });
  });

  it('sprawdza dalej strony, które się da, gdy jednej nie uda się narysować', async () => {
    const pagesInk = [pageWithInk(), whitePage()];
    let drawn = 0;
    const render = () => ({
      promise: drawn++ === 0 ? Promise.reject(new Error('błąd')) : Promise.resolve(),
    });
    mockCanvas(pagesInk[1] as Uint8ClampedArray);
    pdfjs.getDocument.mockReturnValue(
      fakeLoadingTask([[{ str: 'Pierwsza strona' }], [{ str: 'Druga strona' }]], { render }),
    );

    const { hiddenText } = await readPdf(file);

    expect(await hiddenText).toEqual({ pages: [2], failed: true });
  });

  it('nigdy się nie odrzuca: awaria w trakcie sprawdzania daje wynik z błędem i zwalnia pdf.js', async () => {
    mockCanvas(whitePage());
    const task = fakeLoadingTask([[{ str: 'Tekst' }]], { getPageFailsAfter: 1 });
    pdfjs.getDocument.mockReturnValue(task);

    const { document, hiddenText } = await readPdf(file);

    expect(document.pages).toEqual(['Tekst']);
    expect(await hiddenText).toEqual({ pages: [], failed: true });
    expect(task.destroy).toHaveBeenCalledTimes(1);
  });
});
