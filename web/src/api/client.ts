import {
  analysisResultSchema,
  errorResponseSchema,
  type AnalysisResult,
  type AnalyzeRequestInput,
  type ErrorCode,
} from '@pdf-insight/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8787';

/** Odpowiedź API z kodem błędu HTTP. Kod 429 oznacza przekroczony limit zapytań. */
export class ApiError extends Error {
  readonly status: number;
  /** Kod błędu z treści odpowiedzi Workera. Brak, gdy odpowiedź nie ma takiej treści. */
  readonly code: ErrorCode | undefined;

  constructor(status: number, code?: ErrorCode) {
    super(`API odpowiedziało kodem ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** API odpowiedziało poprawnie, ale treść nie zgadza się ze schematem wyniku. */
export class InvalidResponseError extends Error {
  constructor() {
    super('Odpowiedź API ma nieprawidłowy format');
    this.name = 'InvalidResponseError';
  }
}

/** Kończy się bez wartości, gdy API działa. W przeciwnym razie rzuca błąd. */
export async function checkHealth(signal: AbortSignal): Promise<void> {
  const response = await fetch(`${API_URL}/health`, { signal });
  if (!response.ok) throw new ApiError(response.status);
}

/** Wysyła tekst dokumentu do analizy i zwraca wynik sprawdzony tym samym schematem co w Workerze. */
export async function analyzeDocument(
  request: AnalyzeRequestInput,
  signal: AbortSignal,
): Promise<AnalysisResult> {
  const response = await fetch(`${API_URL}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = errorResponseSchema.safeParse(body);
    throw new ApiError(response.status, error.success ? error.data.error.code : undefined);
  }

  const result = analysisResultSchema.safeParse(body);
  if (!result.success) throw new InvalidResponseError();
  return result.data;
}
