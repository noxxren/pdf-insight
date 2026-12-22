export type ErrorCode =
  | 'TOO_MANY_FILES'
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'NOT_PDF'
  | 'PASSWORD_PROTECTED'
  | 'DAMAGED_PDF'
  | 'NO_TEXT'
  | 'READ_FAILED';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  TOO_MANY_FILES: 'Wybierz jeden plik naraz.',
  EMPTY_FILE: 'Ten plik jest pusty. Wybierz inny.',
  FILE_TOO_LARGE: 'Plik jest za duży. Limit to 10 MB.',
  NOT_PDF: 'To nie jest plik PDF. Wybierz dokument w formacie PDF.',
  PASSWORD_PROTECTED: 'PDF jest zabezpieczony hasłem. Zdejmij hasło i wgraj plik ponownie.',
  DAMAGED_PDF: 'PDF jest uszkodzony i nie da się go otworzyć. Wybierz inny plik.',
  NO_TEXT: 'W tym PDF nie ma tekstu, prawdopodobnie to skan. Wybierz PDF z tekstem.',
  READ_FAILED: 'Nie udało się odczytać pliku. Spróbuj ponownie.',
};

/** Błąd, który umiemy wyjaśnić użytkownikowi. */
export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.name = 'AppError';
    this.code = code;
  }
}
