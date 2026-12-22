import type { ErrorCode } from '@pdf-insight/shared';

/** Błąd analizy, który kontroler zamienia na kod HTTP. */
export class AnalysisError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}
