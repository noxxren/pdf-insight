import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { analyzeDocument, checkHealth } from './api/client';
import { AppError, ERROR_MESSAGES } from './lib/errors';
import { readPdf, type ReadResult } from './lib/readPdf';
import { pdfFile, readResult } from './testing/fixtures';

vi.mock('./lib/readPdf', () => ({ readPdf: vi.fn() }));
vi.mock('./api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api/client')>()),
  checkHealth: vi.fn(),
  analyzeDocument: vi.fn(),
}));

const readPdfMock = vi.mocked(readPdf);

beforeEach(() => {
  readPdfMock.mockReset();
  vi.mocked(checkHealth).mockResolvedValue(undefined);
});

async function upload(file: File) {
  await userEvent.setup().upload(screen.getByLabelText('Plik PDF'), file);
}

describe('App', () => {
  it('na początku pokazuje pole wgrywania bez wyniku i bez błędu', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'PDF Insight' })).toBeTruthy();
    expect(screen.getByLabelText('Wgrywanie pliku')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Liczba stron', { exact: false })).toBeNull();
  });

  describe('strona testowa', () => {
    it('nie pokazuje analizy AI w zwykłej aplikacji', async () => {
      readPdfMock.mockResolvedValue(readResult());
      render(<App />);

      await upload(pdfFile());
      await screen.findByRole('heading', { name: 'umowa.pdf' });

      expect(screen.queryByRole('button', { name: 'Analizuj dokument' })).toBeNull();
      expect(screen.queryByText('strona testowa')).toBeNull();
    });

    it('pokazuje etykietę i przycisk analizy po wczytaniu pliku', async () => {
      readPdfMock.mockResolvedValue(readResult());
      render(<App testMode />);

      expect(screen.getByText('strona testowa')).toBeTruthy();
      await upload(pdfFile());

      expect(await screen.findByRole('button', { name: 'Analizuj dokument' })).toBeTruthy();
    });

    it('po wyborze innego pliku zaczyna analizę od nowa i nie zostawia starego wyniku', async () => {
      vi.mocked(analyzeDocument).mockResolvedValue({
        document: {
          fileName: 'a.pdf',
          pages: 3,
          language: 'pl',
          type: 'umowa',
          title: null,
          date: null,
        },
        summary: 'Wynik dla pierwszego pliku.',
        keyPoints: ['Pierwszy', 'Drugi', 'Trzeci'],
        entities: { organizations: [], people: [] },
        amounts: [],
        dates: [],
        keywords: [],
        warnings: [],
        errors: [],
      });
      readPdfMock.mockResolvedValue(readResult());
      render(<App testMode />);
      const user = userEvent.setup();

      await upload(pdfFile('a.pdf'));
      await user.click(await screen.findByRole('button', { name: 'Analizuj dokument' }));
      await screen.findByRole('heading', { name: 'Podsumowanie' });
      await upload(pdfFile('b.pdf'));

      expect(await screen.findByRole('button', { name: 'Analizuj dokument' })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Podsumowanie' })).toBeNull();
    });
  });

  it('ma w nagłówku przełącznik motywu', () => {
    render(<App />);

    expect(screen.getByRole('button', { name: 'Tryb ciemny' })).toBeTruthy();
  });

  it('czyta wybrany plik i pokazuje podgląd dokumentu', async () => {
    readPdfMock.mockResolvedValue(readResult());
    render(<App />);

    await upload(pdfFile());

    expect(await screen.findByRole('heading', { name: 'umowa.pdf' })).toBeTruthy();
    expect(screen.getByText(/Strony bez tekstu: 2\./)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('pokazuje, że czyta plik, i blokuje wybór innego do końca odczytu', async () => {
    let finish: (result: ReadResult) => void = () => undefined;
    readPdfMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<App />);

    await upload(pdfFile('duza-umowa.pdf'));

    expect(screen.getByText('Czytam plik duza-umowa.pdf…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Wybierz plik' }).hasAttribute('disabled')).toBe(
      true,
    );

    finish(readResult());
    expect(await screen.findByRole('heading', { name: 'umowa.pdf' })).toBeTruthy();
    expect(screen.queryByText(/Czytam plik/)).toBeNull();
  });

  describe('tekst niewidoczny dla człowieka', () => {
    it('pokazuje podgląd od razu i mówi, że sprawdzanie trwa, a potem ostrzega o stronach', async () => {
      let finish: (pages: number[]) => void = () => undefined;
      const slow = new Promise<number[]>((resolve) => (finish = resolve));
      readPdfMock.mockResolvedValue(readResult(slow));
      render(<App />);

      await upload(pdfFile());

      expect(await screen.findByRole('heading', { name: 'umowa.pdf' })).toBeTruthy();
      expect(screen.getByText(/trwa sprawdzanie tekstu niewidocznego/)).toBeTruthy();

      finish([4]);

      expect(
        await screen.findByText(/Strony z tekstem niewidocznym dla człowieka: 4\./),
      ).toBeTruthy();
      expect(screen.queryByText(/trwa sprawdzanie/)).toBeNull();
    });

    it('nie ostrzega, gdy ukrytego tekstu nie znaleziono', async () => {
      readPdfMock.mockResolvedValue(readResult([]));
      render(<App />);

      await upload(pdfFile());

      await waitFor(() => expect(screen.queryByText(/trwa sprawdzanie/)).toBeNull());
      expect(screen.queryByText(/niewidocznym dla człowieka/)).toBeNull();
    });

    it('ignoruje spóźniony wynik sprawdzania poprzedniego pliku', async () => {
      let finishFirst: (pages: number[]) => void = () => undefined;
      const first = new Promise<number[]>((resolve) => (finishFirst = resolve));
      readPdfMock
        .mockResolvedValueOnce({
          document: { ...readResult().document, fileName: 'a.pdf' },
          hiddenText: first.then((pages) => ({ pages, failed: false })),
        })
        .mockResolvedValueOnce({
          document: { ...readResult().document, fileName: 'b.pdf' },
          hiddenText: new Promise(() => undefined),
        });
      render(<App />);

      await upload(pdfFile('a.pdf'));
      await screen.findByRole('heading', { name: 'a.pdf' });
      await upload(pdfFile('b.pdf'));
      await screen.findByRole('heading', { name: 'b.pdf' });

      await act(async () => {
        finishFirst([4]);
        await first;
      });

      expect(screen.queryByText(/Strony z tekstem niewidocznym/)).toBeNull();
      expect(screen.getByText(/trwa sprawdzanie/)).toBeTruthy();
    });
  });

  describe('błędy', () => {
    it('odrzuca plik, który nie jest PDF-em, i nie próbuje go czytać', async () => {
      render(<App />);

      await upload(pdfFile('udaje.pdf', 'to jest zwykły tekst'));

      expect((await screen.findByRole('alert')).textContent).toBe(ERROR_MESSAGES.NOT_PDF);
      expect(readPdfMock).not.toHaveBeenCalled();
    });

    it('odrzuca pusty plik', async () => {
      render(<App />);

      await upload(pdfFile('pusty.pdf', ''));

      expect((await screen.findByRole('alert')).textContent).toBe(ERROR_MESSAGES.EMPTY_FILE);
    });

    it('odrzuca kilka plików naraz', () => {
      render(<App />);

      fireEvent.drop(screen.getByLabelText('Wgrywanie pliku'), {
        dataTransfer: { files: [pdfFile('a.pdf'), pdfFile('b.pdf')] },
      });

      expect(screen.getByRole('alert').textContent).toBe(ERROR_MESSAGES.TOO_MANY_FILES);
      expect(readPdfMock).not.toHaveBeenCalled();
    });

    it('ignoruje upuszczenie bez plików', () => {
      render(<App />);

      fireEvent.drop(screen.getByLabelText('Wgrywanie pliku'), { dataTransfer: { files: [] } });

      expect(screen.queryByRole('alert')).toBeNull();
    });

    it.each(['PASSWORD_PROTECTED', 'DAMAGED_PDF', 'NO_TEXT'] as const)(
      'pokazuje komunikat dla błędu %s zgłoszonego przy odczycie',
      async (code) => {
        readPdfMock.mockRejectedValue(new AppError(code));
        render(<App />);

        await upload(pdfFile());

        expect((await screen.findByRole('alert')).textContent).toBe(ERROR_MESSAGES[code]);
      },
    );

    it('pokazuje ogólny komunikat dla nieznanego błędu', async () => {
      readPdfMock.mockRejectedValue(new Error('coś poszło nie tak w pdf.js'));
      render(<App />);

      await upload(pdfFile());

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(ERROR_MESSAGES.READ_FAILED);
      expect(alert.textContent).not.toContain('pdf.js');
    });

    it('po błędzie pozwala wybrać inny plik i zastępuje błąd wynikiem', async () => {
      readPdfMock
        .mockRejectedValueOnce(new AppError('DAMAGED_PDF'))
        .mockResolvedValueOnce(readResult());
      render(<App />);

      await upload(pdfFile('zly.pdf'));
      expect(await screen.findByRole('alert')).toBeTruthy();

      await upload(pdfFile('dobry.pdf'));

      expect(await screen.findByRole('heading', { name: 'umowa.pdf' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('po nowym wyborze usuwa poprzedni wynik', async () => {
      readPdfMock
        .mockResolvedValueOnce(readResult())
        .mockRejectedValueOnce(new AppError('NO_TEXT'));
      render(<App />);

      await upload(pdfFile('a.pdf'));
      await screen.findByRole('heading', { name: 'umowa.pdf' });
      await upload(pdfFile('b.pdf'));

      expect((await screen.findByRole('alert')).textContent).toBe(ERROR_MESSAGES.NO_TEXT);
      expect(screen.queryByRole('heading', { name: 'umowa.pdf' })).toBeNull();
    });
  });
});
