import { useId } from 'react';
import { useApiStatusContext } from '../lib/ApiStatusContext';
import type { ApiStatus as Status } from '../lib/useApiStatus';

const INFO: Record<Status, { label: string; description: string }> = {
  checking: {
    label: 'Sprawdzam połączenie z API',
    description: 'Szara kropka: sprawdzam, czy serwer odpowiada.',
  },
  ok: {
    label: 'API działa',
    description: 'Zielona kropka: serwer odpowiada i można analizować dokumenty.',
  },
  'rate-limited': {
    label: 'Przekroczono limit zapytań',
    description:
      'Żółta kropka: przekroczono limit zapytań (3 na minutę). Poczekaj chwilę, a potem kliknij kropkę, aby sprawdzić ponownie.',
  },
  error: {
    label: 'Błąd serwera',
    description:
      'Czerwona kropka: serwer nie odpowiada albo zwrócił błąd. Kliknij kropkę, aby sprawdzić ponownie.',
  },
};

/** Kropka obok tytułu: kolor mówi o stanie API, a opis pojawia się po najechaniu albo ustawieniu fokusu. */
export function ApiStatus() {
  const { status, recheck } = useApiStatusContext();
  const tooltipId = useId();
  const { label, description } = INFO[status];

  return (
    <span className="api-status">
      <button
        type="button"
        className={`api-dot api-dot-${status}`}
        aria-label={label}
        aria-describedby={tooltipId}
        onClick={recheck}
      />
      <span role="tooltip" id={tooltipId} className="api-tooltip">
        {description}
      </span>
      <span role="status" className="sr-only">
        {label}
      </span>
    </span>
  );
}
