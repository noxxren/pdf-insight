import type { Warning } from '@pdf-insight/shared';
import { amountsInText, toCents } from './amounts';

type Amount = { value: number; currency: string };

/** Ostrzeżenie o znakach niewidocznych dla człowieka, które usunęliśmy z tekstu. */
export function invisibleCharacterWarnings(count: number): Warning[] {
  return count > 0 ? [{ code: 'INVISIBLE_CHARACTERS', detail: String(count) }] : [];
}

/** Ostrzeżenie o stronach z tekstem, którego człowiek nie widzi po otwarciu pliku. */
export function hiddenTextWarnings(pages: number[]): Warning[] {
  if (pages.length === 0) return [];
  const unique = [...new Set(pages)].sort((a, b) => a - b);
  return [{ code: 'HIDDEN_TEXT', detail: unique.join(', ') }];
}

/** Ostrzeżenie o poleceniu dla AI ukrytym w dokumencie. Decyzję podejmuje model, a kod ją tylko zapisuje. */
export function instructionWarnings(found: boolean): Warning[] {
  return found ? [{ code: 'EMBEDDED_INSTRUCTION', detail: null }] : [];
}

/** Ostrzeżenia liczy kod, a nie model, więc da się je przetestować. */
export function findWarnings(pages: string[], amounts: Amount[]): Warning[] {
  const warnings: Warning[] = [];

  const pagesWithoutText = pages.flatMap((text, index) => (text.trim() === '' ? [index + 1] : []));
  if (pagesWithoutText.length > 0) {
    warnings.push({ code: 'PAGES_WITHOUT_TEXT', detail: pagesWithoutText.join(', ') });
  }

  const textAmounts = amountsInText(pages.join('\n'));
  for (const amount of amounts) {
    if (!textAmounts.has(toCents(amount.value))) {
      warnings.push({ code: 'AMOUNT_NOT_IN_TEXT', detail: `${amount.value} ${amount.currency}` });
    }
  }

  return warnings;
}
