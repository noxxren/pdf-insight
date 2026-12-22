import { useEffect, useState } from 'react';
import { checkHealth } from '../api/client';

type Status = 'loading' | 'ok' | 'error';

const MESSAGES: Record<Status, string> = {
  loading: 'Łączę z API…',
  ok: 'API działa',
  error: 'Brak połączenia z API',
};

export function ApiStatus() {
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(1);

  // Uruchamia się po pokazaniu komponentu i po każdej zmianie "attempt".
  useEffect(() => {
    const controller = new AbortController();

    checkHealth(controller.signal)
      .then(() => setStatus('ok'))
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });

    // Sprzątanie: przerywa zapytanie, gdy komponent znika lub zaczyna się nowa próba.
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setStatus('loading');
    setAttempt(attempt + 1);
  }

  return (
    <section className="status">
      <p role="status" className={`status-text status-${status}`}>
        {MESSAGES[status]}
      </p>
      {status === 'error' && (
        <button type="button" onClick={retry}>
          Spróbuj ponownie
        </button>
      )}
    </section>
  );
}
