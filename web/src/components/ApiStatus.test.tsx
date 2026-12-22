import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, checkHealth } from '../api/client';
import { ApiStatusProvider } from '../lib/ApiStatusContext';
import { HEALTH_INTERVAL_MS } from '../lib/useApiStatus';
import { ApiStatus } from './ApiStatus';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  checkHealth: vi.fn(),
}));
const checkHealthMock = vi.mocked(checkHealth);

beforeEach(() => {
  checkHealthMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

const dot = () => screen.getByRole('button');

function renderStatus() {
  return render(
    <ApiStatusProvider>
      <ApiStatus />
    </ApiStatusProvider>,
  );
}

describe('ApiStatus', () => {
  it('na początku pokazuje szarą kropkę i mówi, że sprawdza połączenie', () => {
    checkHealthMock.mockReturnValue(new Promise(() => undefined));

    renderStatus();

    expect(dot().getAttribute('aria-label')).toBe('Sprawdzam połączenie z API');
    expect(dot().className).toContain('api-dot-checking');
  });

  it('pokazuje zieloną kropkę, gdy API działa', async () => {
    checkHealthMock.mockResolvedValue(undefined);

    renderStatus();

    expect((await screen.findByRole('status')).textContent).toBe('API działa');
    expect(dot().className).toContain('api-dot-ok');
  });

  it('pokazuje żółtą kropkę, gdy API zwróci 429', async () => {
    checkHealthMock.mockRejectedValue(new ApiError(429));

    renderStatus();

    expect((await screen.findByRole('status')).textContent).toBe('Przekroczono limit zapytań');
    expect(dot().className).toContain('api-dot-rate-limited');
  });

  it.each([
    ['błąd serwera', new ApiError(503)],
    ['błąd sieci', new TypeError('Failed to fetch')],
  ])('pokazuje czerwoną kropkę przy: %s', async (_name, error) => {
    checkHealthMock.mockRejectedValue(error);

    renderStatus();

    expect((await screen.findByRole('status')).textContent).toBe('Błąd serwera');
    expect(dot().className).toContain('api-dot-error');
  });

  it.each([
    ['ok', undefined, /Zielona kropka: serwer odpowiada/],
    [
      'limit zapytań',
      new ApiError(429),
      /Żółta kropka: przekroczono limit zapytań \(3 na minutę\)/,
    ],
    ['błąd serwera', new ApiError(500), /Czerwona kropka: serwer nie odpowiada/],
  ])('opisuje znaczenie koloru dla stanu: %s', async (_name, failure, description) => {
    if (failure) checkHealthMock.mockRejectedValue(failure);
    else checkHealthMock.mockResolvedValue(undefined);

    renderStatus();
    await screen.findByRole('status');

    // Opis jest w DOM zawsze (CSS pokazuje go po najechaniu i na fokusie), więc czyta go też czytnik ekranu.
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toMatch(description);
    expect(dot().getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('sprawdza połączenie ponownie po kliknięciu kropki', async () => {
    checkHealthMock.mockRejectedValueOnce(new ApiError(503)).mockResolvedValueOnce(undefined);

    renderStatus();
    await screen.findByText('Błąd serwera', { selector: '.sr-only' });
    await userEvent.setup().click(dot());

    expect(await screen.findByText('API działa', { selector: '.sr-only' })).toBeTruthy();
    expect(checkHealthMock).toHaveBeenCalledTimes(2);
  });

  it('odświeża stan co minutę, więc kropka zmienia kolor, gdy serwer przestanie działać', async () => {
    vi.useFakeTimers();
    checkHealthMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new ApiError(502));

    renderStatus();
    await act(async () => {
      await Promise.resolve();
    });
    expect(dot().className).toContain('api-dot-ok');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(HEALTH_INTERVAL_MS);
    });

    expect(checkHealthMock).toHaveBeenCalledTimes(2);
    expect(dot().className).toContain('api-dot-error');
  });

  it('przerywa zapytanie i zatrzymuje odświeżanie, gdy komponent znika', async () => {
    vi.useFakeTimers();
    checkHealthMock.mockReturnValue(new Promise(() => undefined));

    const { unmount } = renderStatus();
    const signal = checkHealthMock.mock.calls[0]?.[0];
    expect(signal?.aborted).toBe(false);
    unmount();
    await vi.advanceTimersByTimeAsync(HEALTH_INTERVAL_MS * 3);

    expect(signal?.aborted).toBe(true);
    expect(checkHealthMock).toHaveBeenCalledTimes(1);
  });
});
