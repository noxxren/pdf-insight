import { analysisResultSchema, type AnalysisResult } from '@pdf-insight/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ApiError, analyzeDocument, checkHealth } from './api/client';
import { API_ERROR_MESSAGES } from './lib/apiErrors';
import { downloadJson } from './lib/download';
import { AppError, ERROR_MESSAGES } from './lib/errors';
import { readPdf } from './lib/readPdf';
import { analysisResult, pdfDocument, pdfFile, readResult } from './testing/fixtures';

vi.mock('./lib/readPdf', () => ({ readPdf: vi.fn() }));
vi.mock('./lib/download', () => ({ downloadJson: vi.fn() }));
vi.mock('./api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api/client')>()),
  checkHealth: vi.fn(),
  analyzeDocument: vi.fn(),
}));

const readPdfMock = vi.mocked(readPdf);
const analyzeMock = vi.mocked(analyzeDocument);

beforeEach(() => {
  readPdfMock.mockReset();
  analyzeMock.mockReset();
  vi.mocked(downloadJson).mockReset();
  vi.mocked(checkHealth).mockResolvedValue(undefined);
  readPdfMock.mockResolvedValue(readResult());
  analyzeMock.mockResolvedValue(analysisResult);
});

async function upload(file: File) {
  await userEvent.setup().upload(screen.getByLabelText('Plik PDF'), file);
}

/** Wgrywa plik i czeka, aż pojawi się wynik analizy. */
async function uploadAndFinish(file = pdfFile()) {
  render(<App />);
  await upload(file);
  await screen.findByText('Czas analizy', { exact: false });
}

const dot = () => screen.getByRole('button', { name: /API|limit zapytań|Błąd serwera|Sprawdzam/ });

describe('App: ekran startowy', () => {
  it('pokazuje tytuł, pole wgrywania i podpowiedź', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'PDF Insight' })).toBeTruthy();
    expect(screen.getByLabelText('Wgrywanie pliku')).toBeTruthy();
    expect(screen.getByText('Wgraj PDF, aby zobaczyć podsumowanie i dane.')).toBeTruthy();
  });

  it('uprzedza, że tekst trafi do API AI, zanim użytkownik wgra plik', () => {
    render(<App />);

    expect(screen.getByText(/zostanie wysłany do API Claude \(Anthropic\)/)).toBeTruthy();
    expect(analyzeMock).not.toHaveBeenCalled();
  });

  it('ma w nagłówku przełącznik motywu i kropkę stanu API', async () => {
    render(<App />);

    expect(screen.getByRole('button', { name: 'Tryb ciemny' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'API działa' })).toBeTruthy();
  });
});

describe('App: analiza po wgraniu pliku', () => {
  it('wysyła tekst do analizy sam, bez dodatkowego kliknięcia, dokładnie raz', async () => {
    await uploadAndFinish();

    expect(analyzeMock).toHaveBeenCalledTimes(1);
    expect(analyzeMock.mock.calls[0]?.[0]).toEqual({
      fileName: 'umowa.pdf',
      pages: pdfDocument.pages,
    });
  });

  it('pokazuje, że analiza trwa, a tekst dokumentu jest już w stronie', async () => {
    analyzeMock.mockReturnValue(new Promise(() => undefined));
    render(<App />);

    await upload(pdfFile());

    expect(await screen.findByText(/Analizuję dokument, to potrwa do 30 sekund/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'umowa.pdf' })).toBeTruthy();
    expect(screen.getByText(/trwa analiza/)).toBeTruthy();
  });

  it('nie pozwala pobrać wyniku, dopóki analiza trwa', async () => {
    analyzeMock.mockReturnValue(new Promise(() => undefined));
    render(<App />);

    await upload(pdfFile());

    expect(
      (await screen.findByRole('button', { name: 'Pobierz JSON' })).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('nie pozwala pobrać wyniku, dopóki trwa sprawdzanie tekstu niewidocznego', async () => {
    let finishHidden: (pages: number[]) => void = () => undefined;
    readPdfMock.mockResolvedValue(
      readResult(new Promise<number[]>((resolve) => (finishHidden = resolve))),
    );
    render(<App />);

    await upload(pdfFile());
    await screen.findByText('Czas analizy', { exact: false });
    const button = screen.getByRole('button', { name: 'Pobierz JSON' });
    expect(button.hasAttribute('disabled')).toBe(true);

    await act(async () => finishHidden([4]));

    expect(button.hasAttribute('disabled')).toBe(false);
  });

  it('po analizie pokazuje podsumowanie, punkty, podmioty, kwoty, daty i słowa kluczowe', async () => {
    await uploadAndFinish();

    expect(screen.getByText(analysisResult.summary)).toBeTruthy();
    expect(screen.getByText('Wdrożenie w pięciu etapach')).toBeTruthy();
    expect(screen.getByText('Nordwave Logistics sp. z o.o.')).toBeTruthy();
    expect(screen.getByText('Julia Mazur')).toBeTruthy();
    expect(screen.getByText(/184\s500,00\s*zł/)).toBeTruthy();
    expect(screen.getByText('1 kwietnia 2026')).toBeTruthy();
    expect(screen.getByText('CRM')).toBeTruthy();
  });

  it('układa ekran w kafelki: tytuł, ostrzeżenia i błędy, wynik, podgląd JSON, tekst dokumentu', async () => {
    const { container } = render(<App />);
    await upload(pdfFile());
    await screen.findByText('Czas analizy', { exact: false });

    const tiles = Array.from(container.querySelectorAll('section.tile')).slice(1);
    expect(tiles).toHaveLength(5);
    expect(
      within(tiles[0] as HTMLElement).getByRole('heading', { name: 'umowa.pdf' }),
    ).toBeTruthy();
    expect(within(tiles[1] as HTMLElement).getByText('Ostrzeżenia (1)')).toBeTruthy();
    expect(
      within(tiles[2] as HTMLElement).getByRole('heading', { name: 'Wynik analizy' }),
    ).toBeTruthy();
    expect(within(tiles[3] as HTMLElement).getByText('Podgląd JSON')).toBeTruthy();
    expect(within(tiles[4] as HTMLElement).getByText('Tekst dokumentu')).toBeTruthy();
  });

  it('zwija podgląd JSON i tekst dokumentu, a główny widok to wynik', async () => {
    const { container } = render(<App />);
    await upload(pdfFile());
    await screen.findByText('Czas analizy', { exact: false });

    const [jsonTile, textTile] = Array.from(container.querySelectorAll('section.tile')).slice(-2);
    expect((jsonTile?.querySelector('details') as HTMLDetailsElement).open).toBe(false);
    expect((textTile?.querySelector('details') as HTMLDetailsElement).open).toBe(false);
  });
});

describe('App: pobieranie i podgląd JSON', () => {
  it('pobiera plik JSON zgodny ze schematem pod nazwą pliku PDF', async () => {
    await uploadAndFinish();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Pobierz JSON' }));

    expect(downloadJson).toHaveBeenCalledTimes(1);
    const [name, data] = vi.mocked(downloadJson).mock.calls[0] ?? [];
    expect(name).toBe('umowa.pdf');
    expect(analysisResultSchema.safeParse(data).success).toBe(true);
  });

  it('podgląd JSON pokazuje dokładnie to samo, co pobiera przycisk', async () => {
    const { container } = render(<App />);
    await upload(pdfFile());
    await screen.findByText('Czas analizy', { exact: false });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Pobierz JSON' }));
    const downloaded = vi.mocked(downloadJson).mock.calls[0]?.[1];

    expect(JSON.parse(container.querySelector('pre.json')?.textContent ?? 'null')).toEqual(
      downloaded,
    );
  });

  it('dokłada do pobranego pliku ostrzeżenie o tekście niewidocznym dla człowieka', async () => {
    readPdfMock.mockResolvedValue(readResult([4]));
    await uploadAndFinish();
    await screen.findByText(/Strony z tekstem niewidocznym dla człowieka: 4\./);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Pobierz JSON' }));

    const downloaded = vi.mocked(downloadJson).mock.calls[0]?.[1] as AnalysisResult;
    expect(downloaded.warnings.map((warning) => warning.code)).toEqual([
      'HIDDEN_TEXT',
      'PAGES_WITHOUT_TEXT',
    ]);
  });
});

describe('App: ostrzeżenia', () => {
  it('łączy ostrzeżenia Workera i przeglądarki bez powtórzeń', async () => {
    readPdfMock.mockResolvedValue(readResult([4]));
    analyzeMock.mockResolvedValue({
      ...analysisResult,
      warnings: [
        { code: 'EMBEDDED_INSTRUCTION', detail: null },
        { code: 'PAGES_WITHOUT_TEXT', detail: '2' },
      ],
    });
    await uploadAndFinish();
    await screen.findByText(/Strony z tekstem niewidocznym/);

    expect(screen.getByText('Ostrzeżenia (3)')).toBeTruthy();
    expect(screen.getAllByText(/Strony bez tekstu/)).toHaveLength(1);
    expect(screen.getByText(/skierowany do AI/)).toBeTruthy();
  });

  it('mówi, że nie udało się sprawdzić tekstu niewidocznego, zamiast uspokajać', async () => {
    readPdfMock.mockResolvedValue(readResult([], true));
    await uploadAndFinish();

    expect(
      await screen.findByText(/Nie udało się sprawdzić, czy w pliku jest tekst niewidoczny/),
    ).toBeTruthy();
  });

  it('pokazuje błędy odczytu wartości z wyniku', async () => {
    analyzeMock.mockResolvedValue({
      ...analysisResult,
      errors: [{ code: 'INVALID_VALUE', field: 'document.date' }],
    });
    await uploadAndFinish();

    expect(screen.getByText('Błędy (1)')).toBeTruthy();
    expect(screen.getByText(/polu „document.date”/)).toBeTruthy();
  });

  it('nie czeka z wynikiem na sprawdzenie tekstu niewidocznego i dopisuje ostrzeżenie, gdy ono skończy', async () => {
    let finish: (pages: number[]) => void = () => undefined;
    readPdfMock.mockResolvedValue(
      readResult(new Promise<number[]>((resolve) => (finish = resolve))),
    );
    await uploadAndFinish();
    expect(screen.getByText(/trwa sprawdzanie tekstu niewidocznego/)).toBeTruthy();
    expect(screen.getByText(analysisResult.summary)).toBeTruthy();

    await act(async () => finish([4]));

    expect(
      await screen.findByText(/Strony z tekstem niewidocznym dla człowieka: 4\./),
    ).toBeTruthy();
  });
});

describe('App: błędy analizy i ponowienie', () => {
  it.each([
    ['limit zapytań', new ApiError(429, 'RATE_LIMITED'), API_ERROR_MESSAGES.RATE_LIMITED],
    ['odmowa modelu', new ApiError(422, 'AI_REFUSED'), API_ERROR_MESSAGES.AI_REFUSED],
    ['serwer bez kodu', new ApiError(500), API_ERROR_MESSAGES.INTERNAL],
    ['brak połączenia', new TypeError('Failed to fetch'), /połączyć z serwerem/],
  ])('pokazuje komunikat po polsku: %s', async (_name, error, message) => {
    analyzeMock.mockRejectedValue(error);
    render(<App />);

    await upload(pdfFile());

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(message);
    expect(screen.queryByText(analysisResult.summary)).toBeNull();
    expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeTruthy();
  });

  it('ponawia analizę bez ponownego czytania i wgrywania pliku', async () => {
    analyzeMock.mockRejectedValueOnce(new ApiError(503, 'AI_UNAVAILABLE'));
    render(<App />);
    const user = userEvent.setup();
    await upload(pdfFile());
    await user.click(await screen.findByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByText(analysisResult.summary)).toBeTruthy();
    expect(readPdfMock).toHaveBeenCalledTimes(1);
    expect(analyzeMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('nie wysyła dokumentu dłuższego niż limit i od razu mówi dlaczego', async () => {
    readPdfMock.mockResolvedValue({
      ...readResult(),
      document: { ...pdfDocument, pages: ['a'.repeat(23_001)] },
    });
    render(<App />);

    await upload(pdfFile());

    expect((await screen.findByRole('alert')).textContent).toBe(API_ERROR_MESSAGES.TEXT_TOO_LONG);
    expect(analyzeMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Spróbuj ponownie' })).toBeNull();
  });

  it('wysyła dokument o długości równej limitowi', async () => {
    readPdfMock.mockResolvedValue({
      ...readResult(),
      document: { ...pdfDocument, pages: ['a'.repeat(23_000)] },
    });
    await uploadAndFinish();

    expect(analyzeMock).toHaveBeenCalledTimes(1);
  });
});

describe('App: powiadomienie o błędzie analizy', () => {
  it('pokazuje błąd analizy w powiadomieniu obok komunikatu z przyciskiem ponowienia', async () => {
    analyzeMock.mockRejectedValue(new ApiError(429, 'RATE_LIMITED'));
    render(<App />);

    await upload(pdfFile());

    const toast = await screen.findByLabelText('Powiadomienie o błędzie');
    expect(toast.textContent).toContain(API_ERROR_MESSAGES.RATE_LIMITED);
    expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeTruthy();
  });

  it('nie pokazuje powiadomienia, gdy analiza się udała', async () => {
    await uploadAndFinish();

    expect(screen.queryByLabelText('Powiadomienie o błędzie')).toBeNull();
  });

  it('pokazuje powiadomienie znowu, gdy ponowienie kończy się tym samym błędem', async () => {
    const user = userEvent.setup();
    analyzeMock.mockRejectedValue(new ApiError(503, 'AI_UNAVAILABLE'));
    render(<App />);
    await upload(pdfFile());
    await user.click(await screen.findByRole('button', { name: 'Zamknij powiadomienie' }));
    expect(screen.queryByLabelText('Powiadomienie o błędzie')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByLabelText('Powiadomienie o błędzie')).toBeTruthy();
  });

  it('zdejmuje powiadomienie, gdy ponowienie się uda', async () => {
    const user = userEvent.setup();
    analyzeMock.mockRejectedValueOnce(new ApiError(503, 'AI_UNAVAILABLE'));
    render(<App />);
    await upload(pdfFile());
    await screen.findByLabelText('Powiadomienie o błędzie');

    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));
    await screen.findByText('Czas analizy', { exact: false });

    expect(screen.queryByLabelText('Powiadomienie o błędzie')).toBeNull();
  });
});

describe('App: kropka stanu API po analizie', () => {
  it('zmienia się na żółtą po przekroczeniu limitu zapytań', async () => {
    analyzeMock.mockRejectedValue(new ApiError(429, 'RATE_LIMITED'));
    render(<App />);

    await upload(pdfFile());

    expect(await screen.findByRole('button', { name: 'Przekroczono limit zapytań' })).toBeTruthy();
  });

  it('zmienia się na czerwoną, gdy nie ma połączenia', async () => {
    analyzeMock.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<App />);

    await upload(pdfFile());

    expect(await screen.findByRole('button', { name: 'Błąd serwera' })).toBeTruthy();
  });

  it('udana analiza naprawia czerwoną kropkę, bo serwer wyraźnie działa', async () => {
    vi.mocked(checkHealth).mockRejectedValue(new ApiError(503));
    render(<App />);
    await screen.findByRole('button', { name: 'Błąd serwera' });

    await upload(pdfFile());

    expect(await screen.findByRole('button', { name: 'API działa' })).toBeTruthy();
  });

  it('nie zmienia się, gdy błąd dotyczy tylko dokumentu', async () => {
    analyzeMock.mockRejectedValue(new ApiError(422, 'AI_REFUSED'));
    render(<App />);

    await upload(pdfFile());
    await screen.findByRole('alert');

    expect(dot().getAttribute('aria-label')).toBe('API działa');
  });
});

describe('App: kolejny plik', () => {
  it('przerywa trwającą analizę poprzedniego pliku', async () => {
    analyzeMock.mockReturnValue(new Promise(() => undefined));
    render(<App />);

    await upload(pdfFile('a.pdf'));
    await screen.findByText(/Analizuję dokument/);
    const firstSignal = analyzeMock.mock.calls[0]?.[1];
    await upload(pdfFile('b.pdf'));

    expect(firstSignal?.aborted).toBe(true);
  });

  it('przerywa analizę poprzedniego pliku także wtedy, gdy nowy plik się nie wczyta', async () => {
    analyzeMock.mockReturnValue(new Promise(() => undefined));
    render(<App />);

    await upload(pdfFile('a.pdf'));
    await screen.findByText(/Analizuję dokument/);
    const firstSignal = analyzeMock.mock.calls[0]?.[1];
    readPdfMock.mockRejectedValue(new AppError('READ_FAILED'));
    await upload(pdfFile('b.pdf'));

    expect(firstSignal?.aborted).toBe(true);
  });

  it('ignoruje spóźniony wynik analizy poprzedniego pliku', async () => {
    let finishFirst: (result: AnalysisResult) => void = () => undefined;
    analyzeMock
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
      .mockReturnValueOnce(new Promise(() => undefined));
    readPdfMock
      .mockResolvedValueOnce({ ...readResult(), document: { ...pdfDocument, fileName: 'a.pdf' } })
      .mockResolvedValueOnce({ ...readResult(), document: { ...pdfDocument, fileName: 'b.pdf' } });
    render(<App />);

    await upload(pdfFile('a.pdf'));
    await screen.findByRole('heading', { name: 'a.pdf' });
    await upload(pdfFile('b.pdf'));
    await screen.findByRole('heading', { name: 'b.pdf' });
    await act(async () => finishFirst(analysisResult));

    expect(screen.queryByText(analysisResult.summary)).toBeNull();
    expect(screen.getByText(/Analizuję dokument/)).toBeTruthy();
  });

  it('po wgraniu nowego pliku zastępuje stary wynik nowym', async () => {
    await uploadAndFinish(pdfFile('a.pdf'));
    analyzeMock.mockResolvedValue({ ...analysisResult, summary: 'Wynik dla drugiego pliku.' });

    await upload(pdfFile('b.pdf'));

    expect(await screen.findByText('Wynik dla drugiego pliku.')).toBeTruthy();
    expect(screen.queryByText(analysisResult.summary)).toBeNull();
  });
});

describe('App: błędy pliku', () => {
  it('pokazuje, że czyta plik, i blokuje wybór innego do końca odczytu', async () => {
    readPdfMock.mockReturnValue(new Promise(() => undefined));
    render(<App />);

    await upload(pdfFile('duza-umowa.pdf'));

    expect(screen.getByText('Czytam plik duza-umowa.pdf…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Wybierz plik' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('odrzuca plik, który nie jest PDF-em, i nie próbuje go czytać ani analizować', async () => {
    render(<App />);

    await upload(pdfFile('udaje.pdf', 'to jest zwykły tekst'));

    expect((await screen.findByRole('alert')).textContent).toBe(ERROR_MESSAGES.NOT_PDF);
    expect(readPdfMock).not.toHaveBeenCalled();
    expect(analyzeMock).not.toHaveBeenCalled();
  });

  it('pokazuje błąd pliku także w powiadomieniu, a komunikat w stronie zostaje', async () => {
    render(<App />);

    await upload(pdfFile('udaje.pdf', 'to jest zwykły tekst'));

    const toast = await screen.findByLabelText('Powiadomienie o błędzie');
    expect(toast.textContent).toContain(ERROR_MESSAGES.NOT_PDF);
    expect(screen.getByRole('alert').textContent).toBe(ERROR_MESSAGES.NOT_PDF);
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
      expect(analyzeMock).not.toHaveBeenCalled();
    },
  );

  it('pokazuje ogólny komunikat dla nieznanego błędu i nie ujawnia jego treści', async () => {
    readPdfMock.mockRejectedValue(new Error('coś poszło nie tak w pdf.js'));
    render(<App />);

    await upload(pdfFile());

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(ERROR_MESSAGES.READ_FAILED);
    expect(alert.textContent).not.toContain('pdf.js');
  });

  it('po błędzie pozwala wybrać inny plik i zastępuje błąd wynikiem', async () => {
    readPdfMock.mockRejectedValueOnce(new AppError('DAMAGED_PDF'));
    render(<App />);

    await upload(pdfFile('zly.pdf'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await upload(pdfFile('dobry.pdf'));

    expect(await screen.findByText(analysisResult.summary)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
