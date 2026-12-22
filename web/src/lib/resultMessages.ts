import type { FieldError, Warning } from '@pdf-insight/shared';

/** Polski opis ostrzeżenia z wyniku analizy. Worker podaje tylko kod i szczegół. */
export function warningMessage(warning: Warning): string {
  const detail = warning.detail ?? '';

  switch (warning.code) {
    case 'EMBEDDED_INSTRUCTION':
      return 'Dokument zawiera tekst skierowany do AI. Model go zignorował, ale warto sprawdzić dokument.';
    case 'INVISIBLE_CHARACTERS':
      return `Z tekstu usunięto ${detail} niewidocznych znaków, które mogły ukrywać polecenia.`;
    case 'HIDDEN_TEXT':
      return `Strony z tekstem niewidocznym dla człowieka: ${detail}. Ten tekst jest w pliku, ale po jego otwarciu go nie zobaczysz. Przejrzyj te strony, zanim zaufasz wynikowi.`;
    case 'PAGES_WITHOUT_TEXT':
      return `Strony bez tekstu: ${detail}. To prawdopodobnie skany, więc ich treść nie została odczytana.`;
    case 'AMOUNT_NOT_IN_TEXT':
      return `Kwota ${detail} z wyniku nie występuje w tekście dokumentu. Sprawdź ją ręcznie.`;
  }
}

/** Ostrzeżenie widoczne od razu po wczytaniu pliku, gdy nie udało się sprawdzić tekstu niewidocznego. */
export const HIDDEN_TEXT_UNCHECKED_MESSAGE =
  'Nie udało się sprawdzić, czy w pliku jest tekst niewidoczny dla człowieka. Brak ostrzeżenia nie oznacza, że takiego tekstu nie ma, więc przejrzyj dokument ręcznie.';

/** Polski opis wartości, której nie udało się odczytać. */
export function fieldErrorMessage(error: FieldError): string {
  return `Nie udało się odczytać wartości w polu „${error.field}”. Pole zostało pominięte.`;
}
