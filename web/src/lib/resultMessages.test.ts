import { WARNING_CODES } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';
import { HIDDEN_TEXT_UNCHECKED_MESSAGE, fieldErrorMessage, warningMessage } from './resultMessages';

describe('warningMessage', () => {
  it.each(WARNING_CODES)('ma polski opis dla kodu %s', (code) => {
    expect(warningMessage({ code, detail: '4' }).length).toBeGreaterThan(15);
  });

  it('wstawia szczegóły do opisu', () => {
    expect(warningMessage({ code: 'HIDDEN_TEXT', detail: '4, 7' })).toContain('4, 7');
    expect(warningMessage({ code: 'PAGES_WITHOUT_TEXT', detail: '11' })).toContain('11');
    expect(warningMessage({ code: 'INVISIBLE_CHARACTERS', detail: '88' })).toContain('88');
    expect(warningMessage({ code: 'AMOUNT_NOT_IN_TEXT', detail: '295200 PLN' })).toContain(
      '295200 PLN',
    );
  });

  it('opisuje polecenie dla AI bez szczegółów', () => {
    expect(warningMessage({ code: 'EMBEDDED_INSTRUCTION', detail: null })).toMatch(
      /skierowany do AI/,
    );
  });
});

describe('fieldErrorMessage', () => {
  it('podaje nazwę pola, którego nie udało się odczytać', () => {
    expect(fieldErrorMessage({ code: 'INVALID_VALUE', field: 'amounts[2].currency' })).toContain(
      'amounts[2].currency',
    );
  });
});

describe('HIDDEN_TEXT_UNCHECKED_MESSAGE', () => {
  it('mówi, że brak ostrzeżenia nie jest dowodem, i każe przejrzeć dokument', () => {
    expect(HIDDEN_TEXT_UNCHECKED_MESSAGE).toContain('Brak ostrzeżenia nie oznacza');
    expect(HIDDEN_TEXT_UNCHECKED_MESSAGE).toContain('przejrzyj dokument ręcznie');
  });
});
