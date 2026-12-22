import { describe, expect, it } from 'vitest';
import { amountsInText, toCents } from './amounts';

describe('toCents', () => {
  it.each([
    [184500, 18450000],
    [68080.5, 6808050],
    [0.5, 50],
    [0.1 + 0.2, 30],
    [68080.499999, 6808050],
  ])('zamienia %f na %i groszy', (value, cents) => {
    expect(toCents(value)).toBe(cents);
  });
});

describe('amountsInText', () => {
  it.each([
    ['spacja i grosze', 'Wartość: 184 500,00 zł netto', 18450000],
    ['twarda spacja', 'Razem 184\u00a0500 zł', 18450000],
    ['wąska twarda spacja', 'Razem 184\u202f500 zł', 18450000],
    ['kropka jako separator tysięcy', 'Razem 184.500,00 PLN', 18450000],
    ['zapis angielski', 'Total 184,500.00 USD', 18450000],
    ['brak separatora', 'Razem 184500 PLN', 18450000],
    ['niepełne grosze', 'Opłata 27 675,5 zł', 2767550],
    ['grosze', 'Opłata 27 675,50 zł', 2767550],
    ['kwota poniżej złotówki', 'Prowizja 0,50 zł', 50],
    ['kilka grup tysięcy', 'Kapitał 1 234 567,89 zł', 123456789],
    ['kilka kropek jako tysiące', 'Kapitał 1.234.567 zł', 123456700],
    [
      'liczba przełamana między linie',
      'abonament 12 300,00 zł/mies. (295\n200,00 zł za 24 miesiące)',
      29520000,
    ],
    ['kwota po numerze strony w nowej linii', 'Strona 4\n123 zł', 12300],
  ])('znajduje kwotę: %s', (_name, text, cents) => {
    expect(amountsInText(text).has(cents)).toBe(true);
  });

  it.each([
    ['mln', 'wzrost przychodów o 4,2 mln zł rocznie', 420000000],
    ['mln z kropką', 'obrót 4.2 mln PLN', 420000000],
    ['mld', 'budżet 1,5 mld EUR', 150000000000],
    ['tys.', 'opłata 1,5 tys. zł', 150000],
    ['tys bez kropki', 'opłata 12 tys zł', 1200000],
    ['wielkie litery', 'CENA 3 MLN ZŁ', 300000000],
    ['million', 'worth 4.2 million dollars', 420000000],
    ['thousand', 'a fee of 12 thousand euros', 1200000],
  ])('rozumie mnożnik: %s', (_name, text, cents) => {
    expect(amountsInText(text).has(cents)).toBe(true);
  });

  it('bierze pod uwagę obie interpretacje liczby z trzema cyframi po separatorze', () => {
    const found = amountsInText('wartość 12.300');

    expect(found.has(1230000)).toBe(true); // 12 300 (tysiące)
    expect(found.has(1230)).toBe(true); // 12,3 (ułamek)
  });

  it('nie uznaje części większej liczby za kwotę', () => {
    const found = amountsInText('Razem 1 845 000 zł');

    expect(found.has(toCents(184500))).toBe(false);
    expect(found.has(toCents(1845000))).toBe(true);
  });

  it('nie zamienia pierwszej grupy cyfr w kwotę, gdy to część większej liczby', () => {
    expect(amountsInText('184 500,00').has(toCents(184))).toBe(false);
  });

  it('zwraca pusty zbiór dla tekstu bez liczb', () => {
    expect(amountsInText('Umowa o wdrożenie systemu').size).toBe(0);
  });
});
