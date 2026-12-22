// Znaki, których człowiek nie widzi, a które potrafią przenosić ukryty tekst albo mylić czytelnika:
// spacje zerowej szerokości, znaczniki Unicode (U+E0000), selektory wariantów, sterowanie kierunkiem pisma.
// Zostawiamy U+200C i U+200D, bo potrzebują ich m.in. perski i hindi.
const SUSPICIOUS = new RegExp(
  [
    '\\u200B',
    '[\\u2060-\\u2064]',
    '\\u180E',
    '[\\u202A-\\u202E]',
    '[\\u2066-\\u2069]',
    '[\\uFE00-\\uFE0E]',
    '[\\u{E0000}-\\u{E007F}]',
    '[\\u{E0100}-\\u{E01EF}]',
  ].join('|'),
  'gu',
);

// Znaki spotykane w zwykłych dokumentach (miękki łącznik, BOM, selektor emoji). Usuwamy je bez ostrzeżenia.
const HARMLESS = new RegExp(['\\u00AD', '\\uFEFF', '\\uFE0F'].join('|'), 'g');

export type Sanitized = {
  pages: string[];
  /** Ile podejrzanych znaków usunięto. Zwykłe znaki z drugiej listy nie są liczone. */
  suspiciousCount: number;
};

/** Czyści tekst stron, zanim zobaczy go model albo kod sprawdzający kwoty. */
export function sanitizePages(pages: string[]): Sanitized {
  let suspiciousCount = 0;

  const clean = pages.map((page) => {
    suspiciousCount += page.match(SUSPICIOUS)?.length ?? 0;
    // NFKC zamienia m.in. twarde spacje, pełnoszerokie cyfry i ligatury na zwykłe znaki.
    return page.normalize('NFKC').replace(SUSPICIOUS, '').replace(HARMLESS, '');
  });

  return { pages: clean, suspiciousCount };
}
