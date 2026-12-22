import { describe, expect, it } from 'vitest';
import { findPagesWithoutText } from './readPdf';

describe('findPagesWithoutText', () => {
  it('podaje numery stron liczone od 1', () => {
    expect(findPagesWithoutText(['Umowa', '', 'Załącznik', ''])).toEqual([2, 4]);
  });

  it('traktuje same odstępy jak brak tekstu', () => {
    expect(findPagesWithoutText(['Umowa', ' \n '])).toEqual([2]);
  });

  it('zwraca pustą listę, gdy każda strona ma tekst', () => {
    expect(findPagesWithoutText(['Umowa', 'Załącznik'])).toEqual([]);
  });
});
