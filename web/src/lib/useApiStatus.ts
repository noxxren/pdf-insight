import { useEffect, useState } from 'react';
import { ApiError, checkHealth } from '../api/client';

export type ApiStatus = 'checking' | 'ok' | 'rate-limited' | 'error';

/** Co ile sprawdzamy, czy serwer nadal odpowiada. */
export const HEALTH_INTERVAL_MS = 60_000;

/** Stan połączenia z API. Kod 429 to przekroczony limit zapytań, każdy inny błąd to błąd serwera. */
export function useApiStatus() {
  const [status, setStatus] = useState<ApiStatus>('checking');
  const [attempt, setAttempt] = useState(0);

  // Uruchamia się po pokazaniu komponentu i po każdej zmianie "attempt".
  useEffect(() => {
    const controller = new AbortController();

    const check = () =>
      checkHealth(controller.signal).then(
        () => setStatus('ok'),
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setStatus(error instanceof ApiError && error.status === 429 ? 'rate-limited' : 'error');
        },
      );

    void check();
    const timer = setInterval(() => void check(), HEALTH_INTERVAL_MS);

    // Sprzątanie: przerywa zapytanie i zatrzymuje odświeżanie, gdy komponent znika lub zaczyna się nowa próba.
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [attempt]);

  function recheck() {
    setStatus('checking');
    setAttempt((current) => current + 1);
  }

  return { status, recheck, report: setStatus };
}
