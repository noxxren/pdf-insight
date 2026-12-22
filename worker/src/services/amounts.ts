// Jedna reprezentacja kwot dla całej analizy: liczba groszy jako liczba całkowita.
// Dzięki niej kwotę z modelu (184500) i kwotę zapisaną w tekście ("184 500,00 zł") porównujemy
// tak samo, niezależnie od separatorów, miejsc po przecinku i słów typu "mln".

const MULTIPLIERS: Record<string, number> = {
  tys: 1e3,
  mln: 1e6,
  mld: 1e9,
  thousand: 1e3,
  million: 1e6,
  billion: 1e9,
};

const NUMBER = new RegExp(
  [
    // 184 500,00 albo 1 234 567 (spacja, twarda spacja lub koniec linii między grupami)
    '(?<spaced>\\d{1,3}(?:[\\s\\u00a0\\u202f]\\d{3})+(?:[.,]\\d{1,2})?)',
    // 184.500,00, 184,500.00 albo 12.300
    '(?<grouped>\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?)',
    // 184500 albo 4,2
    '(?<plain>\\d+(?:[.,]\\d+)?)',
  ].join('|') + '(?:\\s*(?<unit>tys|mln|mld|thousand|million|billion)\\b)?',
  'gi',
);

export function toCents(value: number): number {
  return Math.round(value * 100);
}

/** "184 500,5" na części: grupy cyfr i miejsca po przecinku. */
function splitSpaced(raw: string): { groups: string[]; decimals: string | undefined } {
  const decimals = /[.,](\d{1,2})$/.exec(raw)?.[1];
  const head = decimals === undefined ? raw : raw.slice(0, -(decimals.length + 1));
  return { groups: head.split(/[\s\u00a0\u202f]/), decimals };
}

function valuesOfSpaced(raw: string): number[] {
  const { groups, decimals } = splitSpaced(raw);
  const suffix = decimals === undefined ? '' : `.${decimals}`;
  // Liczymy też końcówki, bo numer strony przed kwotą ("4⏎123 zł") nie może jej zasłaniać.
  return groups.map((_, start) => Number(groups.slice(start).join('') + suffix));
}

function valuesOfGrouped(raw: string): number[] {
  const parts = raw.split(/[.,]/);
  const separators: string[] = raw.match(/[.,]/g) ?? [];
  const last = parts.at(-1) ?? '';
  const head = parts.slice(0, -1).join('');

  // Dwa rodzaje separatorów: ostatni jest przecinkiem dziesiętnym ("184.500,00").
  if (separators.includes('.') && separators.includes(',')) return [Number(`${head}.${last}`)];
  // Ten sam separator kilka razy: to tysiące ("1.234.567"), chyba że ostatnia grupa to grosze.
  if (separators.length > 1) {
    return [last.length === 3 ? Number(parts.join('')) : Number(`${head}.${last}`)];
  }
  // Jeden separator i trzy cyfry po nim to tysiące ("12.300") albo ułamek ("12.300"), więc bierzemy oba.
  return [Number(parts.join('')), Number(`${head}.${last}`)];
}

/** Wszystkie kwoty, które mogą być zapisane w tekście, w groszach. */
export function amountsInText(text: string): Set<number> {
  const cents = new Set<number>();

  for (const match of text.matchAll(NUMBER)) {
    const { spaced, grouped, plain, unit } = match.groups ?? {};
    const values = spaced
      ? valuesOfSpaced(spaced)
      : grouped
        ? valuesOfGrouped(grouped)
        : [Number((plain ?? '').replace(',', '.'))];
    const multiplier = unit ? (MULTIPLIERS[unit.toLowerCase()] ?? 1) : 1;

    for (const value of values) {
      if (Number.isFinite(value)) cents.add(toCents(value * multiplier));
    }
  }

  return cents;
}
