import { useEffect, useState } from 'react';

/** Powiadomienie. Każde nowe zdarzenie to nowy obiekt, więc ten sam komunikat pokaże się znowu. */
export type Notice = { message: string };

const VISIBLE_MS = 5000;

/**
 * Okienko błędu w prawym górnym rogu. Znika po 5 s, ale nie wtedy, gdy wskaźnik jest nad nim albo
 * fokus w środku (czas czytania nie może uciekać). Nie ma własnej roli dla czytnika ekranu, bo ten
 * sam błąd ogłasza komunikat w wyniku, więc nie byłby czytany dwa razy.
 */
export function Toast({ notice }: { notice: Notice | null }) {
  const [dismissed, setDismissed] = useState<Notice | null>(null);
  const [held, setHeld] = useState(false);
  const visible = notice !== null && notice !== dismissed;

  useEffect(() => {
    if (!visible || held) return;
    const timer = setTimeout(() => setDismissed(notice), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [visible, held, notice]);

  if (notice === null || !visible) return null;

  function close() {
    setDismissed(notice);
    // Zdjęcie okienka spod wskaźnika nie wywoła mouseleave, więc odliczanie następnego ruszyłoby wstrzymane.
    setHeld(false);
  }

  return (
    <aside
      className="toast"
      aria-label="Powiadomienie o błędzie"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <p className="toast-message">{notice.message}</p>
      <button
        type="button"
        className="button-secondary toast-close"
        aria-label="Zamknij powiadomienie"
        onClick={close}
      >
        ×
      </button>
    </aside>
  );
}
