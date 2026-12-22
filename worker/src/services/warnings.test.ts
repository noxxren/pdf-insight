import { describe, expect, it } from 'vitest';
import {
  findWarnings,
  hiddenTextWarnings,
  instructionWarnings,
  invisibleCharacterWarnings,
} from './warnings';

const pln = (value: number) => ({ value, currency: 'PLN' });

describe('findWarnings: strony bez tekstu', () => {
  it('wskazuje numery stron liczone od 1', () => {
    expect(findWarnings(['Tekst', '', 'Tekst', ' \n'], [])).toEqual([
      { code: 'PAGES_WITHOUT_TEXT', detail: '2, 4' },
    ]);
  });

  it('nie ostrzega, gdy każda strona ma tekst', () => {
    expect(findWarnings(['Tekst', 'Drugi'], [])).toEqual([]);
  });
});

describe('findWarnings: kwoty', () => {
  it.each([
    ['spacja i grosze', 'Wartość: 184 500,00 zł netto', 184500],
    ['twarda spacja', 'Razem 184\u00a0500 zł', 184500],
    ['kropka jako separator tysięcy', 'Razem 184.500,00 PLN', 184500],
    ['brak separatora', 'Razem 184500 PLN', 184500],
    ['niepełne grosze', 'Opłata 27 675,5 zł', 27675.5],
    ['grosze', 'Opłata 27 675,50 zł', 27675.5],
    ['kwota poniżej złotówki', 'Prowizja 0,50 zł', 0.5],
    ['kilka liczb w tekście', 'Strona 4 z 12. Razem 226 935,00 zł brutto.', 226935],
  ])('znajduje kwotę: %s', (_name, text, value) => {
    expect(findWarnings([text], [pln(value)])).toEqual([]);
  });

  it('znajduje kwotę z liczbą przełamaną między dwie linie', () => {
    const text = 'abonament 12 300,00 zł/mies. (295\n200,00 zł za 24 miesiące)';

    expect(findWarnings([text], [pln(295200)])).toEqual([]);
  });

  it('znajduje kwotę zapisaną słowem „mln”', () => {
    const text = 'przy założeniu wzrostu przychodów o 4,2\nmln zł rocznie';

    expect(findWarnings([text], [pln(4200000)])).toEqual([]);
  });

  it('porównuje kwoty w groszach, więc błąd zaokrąglenia nie daje fałszywego alarmu', () => {
    expect(findWarnings(['Zaliczka 68 080,50 zł'], [pln(68080.5 + 1e-9)])).toEqual([]);
  });

  it('ostrzega o kwocie, której nie ma w tekście', () => {
    expect(findWarnings(['Razem 184 500,00 zł'], [pln(1)])).toEqual([
      { code: 'AMOUNT_NOT_IN_TEXT', detail: '1 PLN' },
    ]);
  });

  it('nie uznaje części większej liczby za kwotę', () => {
    expect(findWarnings(['Razem 1 845 000 zł'], [pln(184500)])).toEqual([
      { code: 'AMOUNT_NOT_IN_TEXT', detail: '184500 PLN' },
    ]);
  });

  it('ostrzega osobno o każdej brakującej kwocie', () => {
    const warnings = findWarnings(
      ['Razem 100 zł'],
      [pln(100), pln(250000), { value: 7, currency: 'EUR' }],
    );

    expect(warnings).toEqual([
      { code: 'AMOUNT_NOT_IN_TEXT', detail: '250000 PLN' },
      { code: 'AMOUNT_NOT_IN_TEXT', detail: '7 EUR' },
    ]);
  });

  it('łączy ostrzeżenia o stronach i kwotach', () => {
    expect(findWarnings(['Razem 100 zł', ''], [pln(5)]).map((warning) => warning.code)).toEqual([
      'PAGES_WITHOUT_TEXT',
      'AMOUNT_NOT_IN_TEXT',
    ]);
  });
});

describe('instructionWarnings', () => {
  it('ostrzega, gdy model znalazł polecenie dla AI', () => {
    expect(instructionWarnings(true)).toEqual([{ code: 'EMBEDDED_INSTRUCTION', detail: null }]);
  });

  it('milczy, gdy modelu nic nie zaniepokoiło', () => {
    expect(instructionWarnings(false)).toEqual([]);
  });
});

describe('invisibleCharacterWarnings', () => {
  it('podaje, ile podejrzanych znaków usunięto', () => {
    expect(invisibleCharacterWarnings(12)).toEqual([
      { code: 'INVISIBLE_CHARACTERS', detail: '12' },
    ]);
  });

  it('milczy, gdy nic nie usunięto', () => {
    expect(invisibleCharacterWarnings(0)).toEqual([]);
  });
});

describe('hiddenTextWarnings', () => {
  it('wskazuje strony z tekstem niewidocznym dla człowieka, bez powtórzeń i po kolei', () => {
    expect(hiddenTextWarnings([4, 2, 4])).toEqual([{ code: 'HIDDEN_TEXT', detail: '2, 4' }]);
  });

  it('milczy, gdy takich stron nie ma', () => {
    expect(hiddenTextWarnings([])).toEqual([]);
  });
});
