import type { AnalysisResult } from '@pdf-insight/shared';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, analyzeDocument, checkHealth, InvalidResponseError } from '../api/client';
import { API_ERROR_MESSAGES } from '../lib/apiErrors';
import { ApiStatusProvider } from '../lib/ApiStatusContext';
import { pdfDocument } from '../testing/fixtures';
import { AnalysisPanel } from './AnalysisPanel';
import { ApiStatus } from './ApiStatus';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  analyzeDocument: vi.fn(),
  checkHealth: vi.fn(),
}));
const analyzeMock = vi.mocked(analyzeDocument);

const result: AnalysisResult = {
  document: {
    fileName: 'umowa.pdf',
    pages: 3,
    language: 'pl',
    type: 'umowa',
    title: null,
    date: null,
  },
  summary: 'Umowa o wdrożenie.',
  keyPoints: ['Pierwszy', 'Drugi', 'Trzeci'],
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
  warnings: [{ code: 'PAGES_WITHOUT_TEXT', detail: '2' }],
  errors: [{ code: 'INVALID_VALUE', field: 'document.date' }],
};

beforeEach(() => {
  analyzeMock.mockReset();
  vi.mocked(checkHealth).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPanel(hiddenTextPages: number[] | null = [], document = pdfDocument) {
  return render(
    <ApiStatusProvider>
      <ApiStatus />
      <AnalysisPanel
        pdf={document}
        hiddenText={hiddenTextPages === null ? null : { pages: hiddenTextPages, failed: false }}
      />
    </ApiStatusProvider>,
  );
}

const analyzeButton = () => screen.getByRole('button', { name: /Analiz/ });

describe('AnalysisPanel', () => {
  it('uprzedza, że tekst dokumentu zostanie wysłany do zewnętrznego API', () => {
    renderPanel();

    expect(screen.getByText(/zostanie wysłany do API Claude \(Anthropic\)/)).toBeTruthy();
  });

  it('nie wysyła niczego, dopóki użytkownik nie kliknie przycisku', () => {
    renderPanel();

    expect(analyzeMock).not.toHaveBeenCalled();
  });

  it('czeka z analizą na wynik sprawdzania ukrytego tekstu', () => {
    renderPanel(null);

    expect(analyzeButton().hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/Czekam na sprawdzenie tekstu niewidocznego/)).toBeTruthy();
  });

  it('wysyła tekst stron, nazwę pliku i strony z ukrytym tekstem', async () => {
    analyzeMock.mockResolvedValue(result);
    renderPanel([4]);

    await userEvent.setup().click(analyzeButton());

    expect(analyzeMock).toHaveBeenCalledTimes(1);
    expect(analyzeMock.mock.calls[0]?.[0]).toEqual({
      fileName: 'umowa.pdf',
      pages: pdfDocument.pages,
      hiddenTextPages: [4],
    });
  });

  it('pokazuje, że analiza trwa, i blokuje przycisk', async () => {
    analyzeMock.mockReturnValue(new Promise(() => undefined));
    renderPanel();

    await userEvent.setup().click(analyzeButton());

    expect(screen.getByRole('button', { name: 'Analizuję…' }).hasAttribute('disabled')).toBe(true);
  });

  describe('wynik', () => {
    async function analyzeSuccessfully() {
      analyzeMock.mockResolvedValue(result);
      renderPanel();
      await userEvent.setup().click(analyzeButton());
      await screen.findByRole('heading', { name: 'Podsumowanie' });
    }

    it('pokazuje czas analizy i wynik w formacie JSON', async () => {
      await analyzeSuccessfully();

      expect(screen.getByText(/Czas analizy: \d+,\d s/)).toBeTruthy();
      expect(screen.getByText(/"summary": "Umowa o wdrożenie\."/)).toBeTruthy();
    });

    it('pokazuje podsumowanie jako osobny tekst nad wynikiem JSON', async () => {
      await analyzeSuccessfully();

      const summary = screen.getByText('Umowa o wdrożenie.');
      const json = screen.getByRole('heading', { name: 'Wynik w formacie JSON' });
      expect(summary.tagName).toBe('P');
      expect(summary.compareDocumentPosition(json) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('dzieli wynik na trzy kafelki: podsumowanie, ostrzeżenia i błędy oraz JSON', async () => {
      const { container } = renderPanel();
      analyzeMock.mockResolvedValue(result);

      await userEvent.setup().click(analyzeButton());
      await screen.findByRole('heading', { name: 'Podsumowanie' });

      // Pierwszy kafelek to przycisk analizy, a po nim trzy kafelki wyniku.
      expect(container.querySelectorAll('section.tile')).toHaveLength(4);
    });

    it('pokazuje ostrzeżenia i błędy z wyniku po polsku, z licznikami', async () => {
      await analyzeSuccessfully();

      expect(screen.getByText('Ostrzeżenia analizy (1)')).toBeTruthy();
      expect(screen.getByText(/Strony bez tekstu: 2\./)).toBeTruthy();
      expect(screen.getByText('Błędy odczytu wartości (1)')).toBeTruthy();
      expect(screen.getByText(/polu „document.date”/)).toBeTruthy();
    });

    it('pokazuje wynik jako tekst, a nie jako HTML', async () => {
      analyzeMock.mockResolvedValue({ ...result, summary: '<img src=x onerror=alert(1)>' });
      const { container } = renderPanel();

      await userEvent.setup().click(analyzeButton());
      await screen.findByRole('heading', { name: 'Podsumowanie' });

      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('pre')?.textContent).toContain('<img src=x onerror=alert(1)>');
    });

    it('pobiera wynik jako plik JSON o nazwie zgodnej z plikiem PDF', async () => {
      const createObjectURL = vi.fn(() => 'blob:wynik');
      const revokeObjectURL = vi.fn();
      vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      await analyzeSuccessfully();

      await userEvent.setup().click(screen.getByRole('button', { name: 'Pobierz plik JSON' }));

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(click).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:wynik');
      vi.unstubAllGlobals();
    });

    it('zielona kropka zostaje zielona po udanej analizie', async () => {
      await analyzeSuccessfully();

      expect(screen.getByRole('button', { name: 'API działa' })).toBeTruthy();
    });

    it('udana analiza naprawia czerwoną kropkę, bo serwer wyraźnie działa', async () => {
      vi.mocked(checkHealth).mockRejectedValue(new ApiError(503));
      analyzeMock.mockResolvedValue(result);
      renderPanel();
      await screen.findByRole('button', { name: 'Błąd serwera' });

      await userEvent.setup().click(analyzeButton());

      expect(await screen.findByRole('button', { name: 'API działa' })).toBeTruthy();
    });
  });

  describe('błędy', () => {
    it.each([
      ['limit zapytań', new ApiError(429, 'RATE_LIMITED'), API_ERROR_MESSAGES.RATE_LIMITED],
      ['odmowa modelu', new ApiError(422, 'AI_REFUSED'), API_ERROR_MESSAGES.AI_REFUSED],
      [
        'zła odpowiedź modelu',
        new ApiError(502, 'AI_BAD_OUTPUT'),
        API_ERROR_MESSAGES.AI_BAD_OUTPUT,
      ],
      ['serwer bez kodu', new ApiError(500), API_ERROR_MESSAGES.INTERNAL],
    ])('pokazuje komunikat po polsku: %s', async (_name, error, message) => {
      analyzeMock.mockRejectedValue(error);
      renderPanel();

      await userEvent.setup().click(analyzeButton());

      expect((await screen.findByRole('alert')).textContent).toBe(message);
      expect(screen.queryByRole('heading', { name: 'Podsumowanie' })).toBeNull();
    });

    it('zmienia kropkę na żółtą po przekroczeniu limitu zapytań', async () => {
      analyzeMock.mockRejectedValue(new ApiError(429, 'RATE_LIMITED'));
      renderPanel();

      await userEvent.setup().click(analyzeButton());

      expect(
        await screen.findByRole('button', { name: 'Przekroczono limit zapytań' }),
      ).toBeTruthy();
    });

    it('zmienia kropkę na czerwoną, gdy nie ma połączenia z serwerem', async () => {
      analyzeMock.mockRejectedValue(new TypeError('Failed to fetch'));
      renderPanel();

      await userEvent.setup().click(analyzeButton());

      expect(await screen.findByRole('button', { name: 'Błąd serwera' })).toBeTruthy();
      expect(screen.getByRole('alert').textContent).toMatch(/połączyć z serwerem/);
    });

    it('nie zmienia kropki, gdy błąd dotyczy tylko tego dokumentu', async () => {
      analyzeMock.mockRejectedValue(new ApiError(422, 'AI_REFUSED'));
      renderPanel();

      await userEvent.setup().click(analyzeButton());
      await screen.findByRole('alert');

      expect(screen.getByRole('button', { name: 'API działa' })).toBeTruthy();
    });

    it('opisuje odpowiedź w złym formacie', async () => {
      analyzeMock.mockRejectedValue(new InvalidResponseError());
      renderPanel();

      await userEvent.setup().click(analyzeButton());

      expect((await screen.findByRole('alert')).textContent).toMatch(/nieoczekiwanym formacie/);
    });

    it('po błędzie pozwala spróbować ponownie', async () => {
      analyzeMock
        .mockRejectedValueOnce(new ApiError(503, 'AI_UNAVAILABLE'))
        .mockResolvedValueOnce(result);
      renderPanel();
      const user = userEvent.setup();

      await user.click(analyzeButton());
      await screen.findByRole('alert');
      await user.click(analyzeButton());

      expect(await screen.findByRole('heading', { name: 'Podsumowanie' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('nie wysyła dokumentu dłuższego niż limit i od razu mówi dlaczego', async () => {
    renderPanel([], { ...pdfDocument, pages: ['a'.repeat(23_001)] });

    await userEvent.setup().click(analyzeButton());

    expect(analyzeMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(API_ERROR_MESSAGES.TEXT_TOO_LONG);
  });

  it('wysyła dokument o długości równej limitowi', async () => {
    analyzeMock.mockResolvedValue(result);
    renderPanel([], { ...pdfDocument, pages: ['a'.repeat(23_000)] });

    await userEvent.setup().click(analyzeButton());

    expect(analyzeMock).toHaveBeenCalledTimes(1);
  });

  it('spóźniona odpowiedź po zamknięciu panelu nie zmienia kropki', async () => {
    vi.mocked(checkHealth).mockRejectedValue(new ApiError(503));
    let finish: (value: AnalysisResult) => void = () => undefined;
    analyzeMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const tree = (withPanel: boolean) => (
      <ApiStatusProvider>
        <ApiStatus />
        {withPanel && <AnalysisPanel pdf={pdfDocument} hiddenText={{ pages: [], failed: false }} />}
      </ApiStatusProvider>
    );
    const { rerender } = render(tree(true));
    await screen.findByRole('button', { name: 'Błąd serwera' });
    await userEvent.setup().click(analyzeButton());

    rerender(tree(false));
    await act(async () => {
      finish(result);
      await Promise.resolve();
    });

    expect(screen.getByRole('button', { name: 'Błąd serwera' })).toBeTruthy();
  });

  it('przerywa zapytanie, gdy panel znika, i nie zmienia stanu po jego zakończeniu', async () => {
    let finish: (value: typeof result) => void = () => undefined;
    analyzeMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { unmount } = renderPanel();
    await userEvent.setup().click(analyzeButton());
    const signal = analyzeMock.mock.calls[0]?.[1];

    unmount();
    await act(async () => {
      finish(result);
      await Promise.resolve();
    });

    expect(signal?.aborted).toBe(true);
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Podsumowanie' })).toBeNull());
  });
});
