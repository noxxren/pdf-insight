import { describe, expect, it } from 'vitest';
import { buildBlocks, type Block, type LayoutItem } from './layout';

const WIDTH = 600;
const HEIGHT = 800;
const SIZE = 10;

/** Kawałek tekstu w pdf.js: pozycja lewej krawędzi, linia bazowa liczona od dołu strony i szerokość. */
function item(
  str: string,
  x: number,
  y: number,
  size = SIZE,
  width = str.length * size * 0.5,
): LayoutItem {
  return { str, transform: [size, 0, 0, size, x, y], width };
}

/** Linia tekstu zaczynająca się przy lewym marginesie. */
function line(str: string, y: number, x = 50, size = SIZE): LayoutItem {
  return item(str, x, y, size);
}

const build = (items: LayoutItem[]) => buildBlocks(items, WIDTH, HEIGHT);
const texts = (blocks: Block[]) =>
  blocks.map((block) => ('text' in block ? block.text : block.rows));

// Typowa linia akapitu sięga prawego marginesu (x = 550), więc kończące się wcześniej linie kończą akapit.
const FULL = 'a'.repeat(100);

describe('buildBlocks: akapity', () => {
  it('zwraca pustą listę, gdy nie ma tekstu', () => {
    expect(build([])).toEqual([]);
    expect(build([item('', 50, 500)])).toEqual([]);
  });

  it('łączy kolejne linie jednego akapitu w jeden tekst', () => {
    const blocks = build([line(FULL, 500), line(FULL, 488), line(`${FULL} koniec`, 476)]);

    expect(blocks).toEqual([{ kind: 'paragraph', text: `${FULL} ${FULL} ${FULL} koniec` }]);
  });

  it('zaczyna nowy akapit po dużym odstępie między liniami', () => {
    const blocks = build([line(FULL, 500), line(FULL, 488), line(FULL, 440), line(FULL, 428)]);

    expect(blocks).toHaveLength(2);
  });

  it('kończy akapit po linii, która kończy się daleko przed prawym marginesem', () => {
    const blocks = build([
      line(FULL, 500),
      line('Krótka linia kończąca akapit.', 488),
      line(FULL, 476),
    ]);

    expect(texts(blocks)).toEqual([`${FULL} Krótka linia kończąca akapit.`, FULL]);
  });

  it('skleja słowo podzielone łącznikiem na końcu linii', () => {
    const blocks = build([
      line(`${'a'.repeat(95)} wyna-`, 500),
      line(`grodzenie ${'a'.repeat(90)}`, 488),
    ]);

    expect(texts(blocks)[0]).toContain('wynagrodzenie');
  });

  it('nie skleja łącznika, gdy następna linia zaczyna się wielką literą', () => {
    const blocks = build([
      line(`${'a'.repeat(95)} Nord-`, 500),
      line(`Wave ${'a'.repeat(90)}`, 488),
    ]);

    expect(texts(blocks)[0]).toContain('Nord- Wave');
  });

  it('łączy części słowa bez spacji i oddziela słowa od siebie', () => {
    // pdf.js dzieli "wcześniej" na kawałki wokół "ś", a słowa oddziela osobnym kawałkiem ze spacją.
    const blocks = build([
      item('wcze', 50, 500, SIZE, 20),
      item('ś', 70, 500, SIZE, 5),
      item('niej', 75, 500, SIZE, 20),
      item(' ', 95, 500, SIZE, 3),
      item('jest', 98, 500, SIZE, 20),
    ]);

    expect(texts(blocks)).toEqual(['wcześniej jest']);
  });

  it('wstawia spację tam, gdzie kawałki dzieli widoczny odstęp bez osobnej spacji', () => {
    const blocks = build([item('Ala', 50, 500, SIZE, 15), item('ma', 70, 500, SIZE, 10)]);

    expect(texts(blocks)).toEqual(['Ala ma']);
  });
});

describe('buildBlocks: listy i nagłówki', () => {
  it.each([
    '1. Pierwszy punkt',
    '2) Drugi punkt',
    'a) Podpunkt',
    '- Punkt z kreską',
    '• Punkt z kropką',
  ])('zaczyna element listy od: %s', (text) => {
    const blocks = build([line(FULL, 500), line(text, 488)]);

    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'item']);
  });

  it('zaczyna nowy element listy, nawet gdy poprzedni akapit nie skończył się wcześniej', () => {
    const blocks = build([line(`1. ${FULL}`, 500), line(`2. ${FULL}`, 488)]);

    expect(blocks.map((block) => block.kind)).toEqual(['item', 'item']);
  });

  it('łączy kolejne linie jednego elementu listy', () => {
    const blocks = build([line(`1. ${FULL}`, 500), line(`${FULL} koniec`, 488)]);

    expect(blocks).toEqual([{ kind: 'item', text: `1. ${FULL} ${FULL} koniec` }]);
  });

  it.each([
    ['paragraf', '§ 4. Harmonogram realizacji'],
    ['załącznik', 'Załącznik nr 3 — Protokół'],
    ['wielkie litery', 'UMOWA RAMOWA NR 14/2026'],
  ])('rozpoznaje nagłówek: %s', (_name, text) => {
    const blocks = build([line(text, 500), line(FULL, 480)]);

    expect(blocks[0]).toEqual({ kind: 'heading', text });
  });

  it('rozpoznaje nagłówek po większej czcionce', () => {
    const blocks = build([line('Zakres prac', 500, 50, 14), line(FULL, 480), line(FULL, 468)]);

    expect(blocks[0]).toEqual({ kind: 'heading', text: 'Zakres prac' });
  });

  it('nie uznaje długiego zdania wielkimi literami za nagłówek', () => {
    const blocks = build([line('A'.repeat(100), 500), line(FULL, 488)]);

    expect(blocks[0]?.kind).toBe('paragraph');
  });
});

describe('buildBlocks: nagłówek i stopka strony', () => {
  it('oddziela tekst z górnego i dolnego marginesu', () => {
    const blocks = build([
      line('Umowa nr 14/2026 POUFNE', 780),
      line(FULL, 500),
      line('Wersja 1.3 Strona 4 z 12', 20),
    ]);

    expect(blocks.map((block) => block.kind)).toEqual(['header', 'paragraph', 'footer']);
  });

  it('łączy kilka linii stopki w jeden blok', () => {
    const blocks = build([line(FULL, 500), line('Wersja 1.3', 30), line('Strona 4 z 12', 20)]);

    expect(blocks.at(-1)).toEqual({ kind: 'footer', text: 'Wersja 1.3 Strona 4 z 12' });
  });
});

describe('buildBlocks: tabele', () => {
  /** Wiersz trzykolumnowy: etykieta, liczba wyrównana do prawej i kwota. */
  const row = (y: number, a: string, b: string, c: string) => [
    item(a, 50, y, SIZE, a.length * 5),
    item(b, 250, y, SIZE, b.length * 5),
    item(c, 400, y, SIZE, c.length * 5),
  ];

  it('składa kolejne linie z kilkoma kolumnami w tabelę', () => {
    const blocks = build([
      ...row(500, 'Kraj', 'Liczba klientów', 'Udział'),
      ...row(488, 'Polska', '2 140', '58%'),
      ...row(476, 'Niemcy', '520', '17%'),
    ]);

    expect(blocks).toEqual([
      {
        kind: 'table',
        rows: [
          ['Kraj', 'Liczba klientów', 'Udział'],
          ['Polska', '2 140', '58%'],
          ['Niemcy', '520', '17%'],
        ],
      },
    ]);
  });

  it('nie przerywa tabeli kawałkami tekstu ze spacją w środku komórki', () => {
    const blocks = build([
      item('Opóźnienie', 50, 500, SIZE, 50),
      item(' ', 100, 500, SIZE, 120),
      item('0,2%', 250, 500, SIZE, 20),
      item('Opóźnienie', 50, 488, SIZE, 50),
      item(' ', 100, 488, SIZE, 120),
      item('0,3%', 250, 488, SIZE, 20),
    ]);

    expect(blocks[0]).toEqual({
      kind: 'table',
      rows: [
        ['Opóźnienie', '0,2%'],
        ['Opóźnienie', '0,3%'],
      ],
    });
  });

  it('dołącza do komórki linię, która jest dalszym ciągiem zawiniętego tekstu', () => {
    const blocks = build([
      ...row(500, 'Zdarzenie', 'Kara', 'Limit'),
      ...row(488, 'Opóźnienie Go-live ponad 30', 'jednorazowo', '—'),
      item('dni', 50, 476, SIZE, 15),
    ]);

    expect(blocks[0]).toEqual({
      kind: 'table',
      rows: [
        ['Zdarzenie', 'Kara', 'Limit'],
        ['Opóźnienie Go-live ponad 30 dni', 'jednorazowo', '—'],
      ],
    });
  });

  it('wstawia puste komórki, gdy w wierszu brakuje kolumny', () => {
    const blocks = build([
      ...row(500, 'Etap', 'Start', 'Kwota'),
      ...row(488, 'E1', '01.04.2026', '27 675,00'),
      item('Razem', 50, 476, SIZE, 25),
      item('184 500,00', 400, 476, SIZE, 50),
      item('100%', 250, 476, SIZE, 20),
    ]);

    expect(blocks[0]).toMatchObject({
      rows: expect.arrayContaining([['Razem', '100%', '184 500,00']]),
    });
  });

  it('nie zamienia akapitu w tabelę, gdy linie mają jedną kolumnę', () => {
    const blocks = build([line(FULL, 500), line(FULL, 488)]);

    expect(blocks.map((block) => block.kind)).toEqual(['paragraph']);
  });

  it('kończy tabelę przed pełnym akapitem pod nią', () => {
    const blocks = build([
      ...row(500, 'A', 'B', 'C'),
      ...row(488, 'D', 'E', 'F'),
      line(FULL, 470),
      line(FULL, 458),
    ]);

    expect(blocks.map((block) => block.kind)).toEqual(['table', 'paragraph']);
  });
});
