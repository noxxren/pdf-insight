import { MAX_TEXT_LENGTH, type ErrorCode } from '@pdf-insight/shared';
import { ApiError, InvalidResponseError } from '../api/client';
import type { ApiStatus } from './useApiStatus';

const LIMIT = MAX_TEXT_LENGTH.toLocaleString('pl-PL');

/** Worker zwraca kody błędów, a polskie komunikaty powstają dopiero tutaj. */
export const API_ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_REQUEST: 'Serwer uznał dane pliku za niepoprawne. Wgraj plik ponownie.',
  TEXT_TOO_LONG: `Dokument jest za długi do analizy. Limit to ${LIMIT} znaków tekstu.`,
  RATE_LIMITED: 'Przekroczono limit zapytań (3 na minutę). Poczekaj chwilę i spróbuj ponownie.',
  AI_REFUSED: 'Model odmówił analizy tego dokumentu.',
  AI_BAD_OUTPUT: 'Model dwa razy zwrócił odpowiedź w złym formacie. Spróbuj ponownie.',
  AI_UNAVAILABLE: 'Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
  INTERNAL: 'Wystąpił błąd serwera. Spróbuj ponownie później.',
};

const NETWORK_MESSAGE = 'Nie udało się połączyć z serwerem. Sprawdź połączenie i spróbuj ponownie.';
const INVALID_RESPONSE_MESSAGE = 'Serwer zwrócił odpowiedź w nieoczekiwanym formacie.';

/** Komunikat dla użytkownika po nieudanym wywołaniu API. */
export function analysisErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.code ? API_ERROR_MESSAGES[error.code] : API_ERROR_MESSAGES.INTERNAL;
  }
  if (error instanceof InvalidResponseError) return INVALID_RESPONSE_MESSAGE;
  return NETWORK_MESSAGE;
}

/**
 * Stan kropki po wywołaniu API: 429 to limit zapytań, a brak odpowiedzi lub błąd 5xx to błąd serwera.
 * Pozostałe błędy (zły plik, odmowa modelu) znaczą, że serwer działa.
 */
export function apiStatusAfterError(error: unknown): ApiStatus {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'rate-limited';
    return error.status >= 500 ? 'error' : 'ok';
  }
  return error instanceof InvalidResponseError ? 'ok' : 'error';
}
