// Zamienia kawałki tekstu z pdf.js na akapity, nagłówki, listy i tabele, żeby tekst dało się czytać.
// pdf.js podaje każdy kawałek z położeniem na stronie, więc dzielimy tekst według przerw między
// liniami, wcięć i odstępów między kolumnami, a nie według zgadywania ze znaków.

/** Kawałek tekstu z pdf.js (tylko pola, których używamy). */
export type LayoutItem = { str: string; transform: number[]; width: number };

export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'item'; text: string }
  | { kind: 'table'; rows: string[][] }
  | { kind: 'header'; text: string }
  | { kind: 'footer'; text: string };

type Cell = { text: string; left: number; right: number };

type Line = {
  cells: Cell[];
  text: string;
  left: number;
  right: number;
  size: number;
  baseline: number;
};

/** Odstęp większy niż tyle rozmiarów czcionki oddziela kolumny tabeli. */
const COLUMN_GAP = 1.5;
/** Odstęp między wierszami większy niż tyle typowych odstępów zaczyna nowy akapit. */
const PARAGRAPH_GAP = 1.45;
/** Linia kończąca się dalej niż ta część szerokości tekstu przed prawym marginesem kończy akapit. */
const SHORT_LINE = 0.12;
/** Górna i dolna część strony, w której szukamy nagłówka i stopki. */
const MARGIN_ZONE = 0.07;
/** Najwyżej tyle typowych odstępów między liniami tej samej tabeli. */
const TABLE_GAP = 2.2;

const LIST_MARKER = /^(\d+[.)]|[a-z][.)]|[•·–-])\s+/;
const ROW_START = /^[\p{Lu}\d§—–-]/u;

function sizeOf(item: LayoutItem): number {
  return Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0) || 1;
}

/** Grupuje kawałki w linie według wysokości linii bazowej i dzieli linie na komórki. */
function toLines(items: LayoutItem[]): Line[] {
  const fragments = items
    .filter((item) => item.str !== '')
    .map((item) => ({
      text: item.str,
      left: item.transform[4] ?? 0,
      right: (item.transform[4] ?? 0) + item.width,
      baseline: item.transform[5] ?? 0,
      size: sizeOf(item),
    }))
    .sort((a, b) => b.baseline - a.baseline || a.left - b.left);

  const grouped: (typeof fragments)[] = [];
  for (const fragment of fragments) {
    const last = grouped.at(-1);
    const sameLine =
      last !== undefined &&
      Math.abs((last[0]?.baseline ?? 0) - fragment.baseline) <= fragment.size * 0.5;
    if (last && sameLine) last.push(fragment);
    else grouped.push([fragment]);
  }

  return grouped.flatMap((row) => {
    row.sort((a, b) => a.left - b.left);
    const size = Math.max(...row.map((fragment) => fragment.size));
    const cells: Cell[] = [];

    // Odstępy to osobne kawałki tekstu. Liczymy je jako spację, ale nie jako część komórki,
    // bo zajmują całą szerokość przerwy między kolumnami.
    let spaceBefore = false;
    for (const fragment of row) {
      if (fragment.text.trim() === '') {
        spaceBefore = true;
        continue;
      }

      const cell = cells.at(-1);
      const gap = cell ? fragment.left - cell.right : Infinity;
      if (cell && gap <= size * COLUMN_GAP) {
        // Mały odstęp bez spacji to część tego samego słowa, np. "ś" w "wcześniej".
        const needsSpace = spaceBefore || gap > size * 0.2;
        cell.text += (needsSpace ? ' ' : '') + fragment.text;
        cell.right = fragment.right;
      } else {
        cells.push({ text: fragment.text, left: fragment.left, right: fragment.right });
      }
      spaceBefore = false;
    }

    const clean = cells
      .map((cell) => ({ ...cell, text: cell.text.replace(/\s+/g, ' ').trim() }))
      .filter((cell) => cell.text !== '');
    const first = clean[0];
    const last = clean.at(-1);
    if (!first || !last) return [];

    return [
      {
        cells: clean,
        text: clean.map((cell) => cell.text).join(' '),
        left: first.left,
        right: last.right,
        size,
        baseline: row[0]?.baseline ?? 0,
      },
    ];
  });
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Najczęstszy rozmiar czcionki na stronie, ważony długością tekstu. */
function bodySizeOf(lines: Line[]): number {
  const weights = new Map<number, number>();
  for (const line of lines) {
    const key = Math.round(line.size * 2) / 2;
    weights.set(key, (weights.get(key) ?? 0) + line.text.length);
  }
  return [...weights.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 1;
}

function isHeading(line: Line, bodySize: number): boolean {
  if (line.cells.length > 1 || line.text.length > 90) return false;
  if (line.size >= bodySize * 1.15) return true;
  if (/^§/.test(line.text) || /^(Załącznik|Rozdział|Część|Artykuł)\b/i.test(line.text)) return true;
  const letters = line.text.replace(/[^\p{L}]/gu, '');
  return letters.length >= 4 && letters === letters.toUpperCase();
}

const center = (cell: Cell) => (cell.left + cell.right) / 2;
const overlaps = (a: Cell, b: Cell, slack: number) =>
  a.left <= b.right + slack && b.left <= a.right + slack;

/** Odległość komórki od kolumny: liczy się najlepsze dopasowanie lewej krawędzi, prawej lub środka. */
function distance(column: Cell, cell: Cell): number {
  return Math.min(
    Math.abs(column.left - cell.left),
    Math.abs(column.right - cell.right),
    Math.abs(center(column) - center(cell)),
  );
}

/** Indeks kolumny najbliższej komórce. Kolumny mogą być wyrównane do lewej, do prawej albo do środka. */
function columnOf(columns: Cell[], cell: Cell): number {
  return columns.reduce(
    (best, column, index) =>
      distance(column, cell) < distance(columns[best] ?? column, cell) ? index : best,
    0,
  );
}

/**
 * Znajduje tabele: co najmniej dwie kolejne linie z kilkoma komórkami w tych samych kolumnach.
 * Po nich dołączamy linie, które są dalszym ciągiem zawiniętej komórki: zaczynają się małą literą
 * i mieszczą się w kolumnie wiersza powyżej.
 */
function findTables(lines: Line[], spacing: number): Map<number, number> {
  const tables = new Map<number, number>();
  const near = (a: Line, b: Line) => Math.abs(a.baseline - b.baseline) <= spacing * TABLE_GAP;
  const sharesColumn = (a: Line, b: Line) =>
    a.cells.some((x) => b.cells.some((y) => overlaps(x, y, a.size * 0.5)));
  const continues = (candidate: Line, above: Line) =>
    candidate.cells.every(
      (cell) =>
        /^\p{Ll}/u.test(cell.text) &&
        above.cells.some(
          (column) =>
            cell.left >= column.left - above.size && cell.right <= column.right + above.size,
        ),
    );

  let index = 0;
  while (index < lines.length) {
    const line = lines[index] as Line;
    const next = lines[index + 1];
    if (
      line.cells.length < 2 ||
      !next ||
      next.cells.length < 2 ||
      !near(line, next) ||
      !sharesColumn(line, next)
    ) {
      index += 1;
      continue;
    }

    let end = index + 1;
    for (let k = index + 2; k < lines.length; k++) {
      const candidate = lines[k] as Line;
      const above = lines[k - 1] as Line;
      const isRow = candidate.cells.length >= 2 && sharesColumn(above, candidate);
      if (!near(above, candidate) || !(isRow || continues(candidate, above))) break;
      end = k;
    }

    tables.set(index, end);
    index = end + 1;
  }

  return tables;
}

/** Składa wiersze tabeli. Linia zaczynająca się od dużej litery w pierwszej kolumnie to nowy wiersz. */
function toRows(lines: Line[]): string[][] {
  // Kolumny wyznacza wiersz z największą liczbą komórek, a przy remisie ten z dłuższym tekstem (nie nagłówek).
  const widest = lines.reduce((best, line) => {
    if (line.cells.length !== best.cells.length)
      return line.cells.length > best.cells.length ? line : best;
    return line.text.length > best.text.length ? line : best;
  });
  const columns = widest.cells;
  const rows: string[][] = [];

  for (const line of lines) {
    const first = line.cells[0];
    const startsRow =
      rows.length === 0 ||
      (first !== undefined && columnOf(columns, first) === 0 && ROW_START.test(first.text));
    const row = startsRow ? columns.map(() => '') : (rows.at(-1) as string[]);
    if (startsRow) rows.push(row);

    for (const cell of line.cells) {
      let column = columnOf(columns, cell);
      // Zajęta kolumna w nowym wierszu oznacza, że komórka należy do następnej wolnej.
      while (startsRow && row[column] !== '' && column < row.length - 1) column += 1;
      row[column] = `${row[column] ?? ''}${row[column] ? ' ' : ''}${cell.text}`;
    }
  }

  return rows;
}

function joinLines(lines: string[]): string {
  return lines.reduce((text, next) => {
    if (text === '') return next;
    // "wyna-" i "grodzenie" to jedno słowo podzielone na końcu linii.
    if (/\p{L}-$/u.test(text) && /^\p{Ll}/u.test(next)) return text.slice(0, -1) + next;
    return `${text} ${next}`;
  }, '');
}

export function buildBlocks(items: LayoutItem[], pageWidth: number, pageHeight: number): Block[] {
  const lines = toLines(items);
  if (lines.length === 0) return [];

  const bodySize = bodySizeOf(lines);
  const gaps = lines
    .slice(1)
    .map((line, index) => (lines[index]?.baseline ?? 0) - line.baseline)
    .filter((gap) => gap > 0 && gap < bodySize * 3);
  const spacing = median(gaps) || bodySize * 1.2;
  const leftEdge = lines.reduce((least, line) => Math.min(least, line.left), pageWidth);
  const wide = lines.filter((line) => line.text.length >= 30);
  const rightEdge = Math.max(...(wide.length > 0 ? wide : lines).map((line) => line.right));

  const tableStart = findTables(lines, spacing);
  const blocks: Block[] = [];
  let paragraph: { kind: 'paragraph' | 'item'; lines: string[]; last: Line } | null = null;

  const flushParagraph = () => {
    if (paragraph) blocks.push({ kind: paragraph.kind, text: joinLines(paragraph.lines) });
    paragraph = null;
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] as Line;

    const tableEnd = tableStart.get(index);
    if (tableEnd !== undefined) {
      flushParagraph();
      blocks.push({ kind: 'table', rows: toRows(lines.slice(index, tableEnd + 1)) });
      index = tableEnd;
      continue;
    }

    const nearTop = line.baseline > pageHeight * (1 - MARGIN_ZONE);
    const nearBottom = line.baseline < pageHeight * MARGIN_ZONE;
    if (nearTop || nearBottom) {
      flushParagraph();
      const kind = nearTop ? 'header' : 'footer';
      const previous = blocks.at(-1);
      if (previous?.kind === kind) previous.text += ` ${line.text}`;
      else blocks.push({ kind, text: line.text });
      continue;
    }

    if (isHeading(line, bodySize)) {
      flushParagraph();
      blocks.push({ kind: 'heading', text: line.text });
      continue;
    }

    const previous: Line | undefined = paragraph?.last;
    const bigGap =
      previous !== undefined && previous.baseline - line.baseline > spacing * PARAGRAPH_GAP;
    const previousEnded =
      previous !== undefined && rightEdge - previous.right > (rightEdge - leftEdge) * SHORT_LINE;
    const startsItem = LIST_MARKER.test(line.text);

    if (paragraph && !bigGap && !previousEnded && !startsItem) {
      paragraph.lines.push(line.text);
      paragraph.last = line;
      continue;
    }

    flushParagraph();
    paragraph = { kind: startsItem ? 'item' : 'paragraph', lines: [line.text], last: line };
  }

  flushParagraph();
  return blocks;
}
