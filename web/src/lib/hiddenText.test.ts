import { describe, expect, it } from 'vitest';
import { hasHiddenText, type Pixels, type TextPiece } from './hiddenText';

const WIDTH = 100;
const HEIGHT = 100;
// Przekształcenie widoku pdf.js dla strony o wysokości 100 przy skali 1: odwraca oś pionową.
const VIEW = [1, 0, 0, -1, 0, HEIGHT];

type Rect = { x: number; y: number; width: number; height: number; gray: number };

/** Biała strona 100x100 z prostokątami w podanym kolorze szarości (0 = czarny, 255 = biały). */
function page(...rects: Rect[]): Pixels {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
  for (const rect of rects) {
    for (let y = rect.y; y < rect.y + rect.height; y++) {
      for (let x = rect.x; x < rect.x + rect.width; x++) {
        data.set([rect.gray, rect.gray, rect.gray, 255], (y * WIDTH + x) * 4);
      }
    }
  }
  return { data, width: WIDTH, height: HEIGHT };
}

/** Tekst o danej czcionce, z linią bazową na (x, y) liczonej od góry strony, jak widzi ją człowiek. */
function piece(str: string, x: number, baselineFromTop: number, size = 10, width = 40): TextPiece {
  return { str, transform: [size, 0, 0, size, x, HEIGHT - baselineFromTop], width };
}

const hidden = (pieces: TextPiece[], pixels: Pixels) => hasHiddenText(pieces, VIEW, pixels);

// Czarny atrament pod tekstem "Umowa" zaczynającym się w (10, 30) i mającym 40 x 8 pikseli.
const ink = (gray = 0): Rect => ({ x: 10, y: 22, width: 40, height: 8, gray });
const TEXT = piece('Umowa ramowa', 10, 30);

describe('hasHiddenText: tekst widoczny', () => {
  it('czarny tekst na białym tle jest widoczny', () => {
    expect(hidden([TEXT], page(ink()))).toBe(false);
  });

  it('jasny tekst na ciemnym tle jest widoczny', () => {
    const darkBackground = page({ x: 0, y: 0, width: WIDTH, height: HEIGHT, gray: 0 }, ink(255));

    expect(hidden([TEXT], darkBackground)).toBe(false);
  });

  it('pomija odstępy i puste kawałki', () => {
    expect(hidden([piece('   ', 10, 30), piece('', 10, 30)], page())).toBe(false);
  });

  it('pomija tekst obrócony, bo nie umiemy go sprawdzić', () => {
    const rotated: TextPiece = {
      str: 'Pionowy tekst',
      transform: [0, 10, -10, 0, 50, 20],
      width: 30,
    };

    expect(hidden([rotated], page())).toBe(false);
  });
});

describe('hasHiddenText: tekst niewidoczny', () => {
  it('biały tekst na białym tle', () => {
    expect(hidden([TEXT], page())).toBe(true);
  });

  it('tekst o kontraście poniżej progu', () => {
    expect(hidden([TEXT], page(ink(250)))).toBe(true);
  });

  it('tekst poza stroną, także po lewej i na dole', () => {
    expect(hidden([piece('Poza stroną', 500, 30)], page(ink()))).toBe(true);
    expect(hidden([piece('Poza stroną', -80, 30)], page(ink()))).toBe(true);
    expect(hidden([piece('Poza stroną', 10, 500)], page(ink()))).toBe(true);
  });

  it('mikroskopijna czcionka, nawet gdy pod nią jest kontrast', () => {
    expect(hidden([piece('Drobny druk', 10, 30, 2)], page(ink()))).toBe(true);
  });

  it('prostokąt tekstu wystający poza stronę liczy się tylko w widocznej części', () => {
    const edge = piece('Widoczny', 60, 30, 10, 200);
    const pixels = page({ x: 60, y: 22, width: 40, height: 8, gray: 0 });

    expect(hidden([edge], pixels)).toBe(false);
  });
});

describe('hasHiddenText: próg i suma', () => {
  it('strona jest podejrzana od 5 niewidocznych znaków', () => {
    expect(hidden([piece('x'.repeat(5), 10, 30)], page())).toBe(true);
    expect(hidden([piece('x'.repeat(4), 10, 30)], page())).toBe(false);
  });

  it('sumuje znaki ze wszystkich ukrytych kawałków, a widocznych nie liczy', () => {
    const pieces = [piece('abc', 10, 30), piece('def', 10, 60), piece('Widoczne', 10, 90)];
    const pixels = page({ x: 10, y: 82, width: 40, height: 8, gray: 0 });

    expect(hidden(pieces, pixels)).toBe(true);
    expect(hidden(pieces.slice(0, 1), pixels)).toBe(false);
  });

  it('używa położenia z przekształcenia widoku, więc przesunięcie strony zmienia wynik', () => {
    // Strona przesunięta o 60 pikseli w dół: tekst ląduje poza narysowanym płótnem.
    const shifted = [1, 0, 0, -1, 0, HEIGHT + 60];

    expect(hasHiddenText([TEXT], shifted, page(ink()))).toBe(true);
    expect(hasHiddenText([TEXT], VIEW, page(ink()))).toBe(false);
  });
});
