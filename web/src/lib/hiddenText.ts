// Wykrywa tekst, który jest w PDF, ale człowiek nie zobaczy go po otwarciu pliku: biały na białym,
// mikroskopijny, poza stroną albo wcale niewyrysowany. Strona jest rysowana w skali 1, a pod każdym
// kawałkiem tekstu sprawdzamy kontrast pikseli. Gdy go nie ma, człowiek tego tekstu nie przeczyta.

/** Kawałek tekstu z pdf.js (tylko pola, których używamy). */
export type TextPiece = { str: string; transform: number[]; width: number };

/** Piksele w formacie RGBA, tak jak zwraca je ImageData. */
export type Pixels = { data: ArrayLike<number>; width: number; height: number };

type Box = { left: number; top: number; width: number; height: number };

/** Najmniejszy stosunek jasności tła do tekstu, który człowiek odczyta. Poniżej tekst jest ukryty. */
const MIN_CONTRAST_RATIO = 1.5;

/** Czcionki mniejsze (w pikselach) są nieczytelne. */
const MIN_FONT_SIZE = 3;

/** Pojedyncze nieczytelne znaki nie wystarczą, żeby uznać stronę za podejrzaną. */
const MIN_HIDDEN_CHARACTERS = 5;

/** Prostokąt tekstu obejmuje też elementy liter poniżej linii, np. "g" i "y". */
const LINE_HEIGHT = 1.25;

/** Mnoży macierze przekształceń w takim samym zapisie, jakiego używa pdf.js. */
function multiply(a: number[], b: number[]): number[] {
  const [a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0] = a;
  const [b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0] = b;
  return [
    a0 * b0 + a2 * b1,
    a1 * b0 + a3 * b1,
    a0 * b2 + a2 * b3,
    a1 * b2 + a3 * b3,
    a0 * b4 + a2 * b5 + a4,
    a1 * b4 + a3 * b5 + a5,
  ];
}

/** Położenie tekstu na narysowanej stronie i rozmiar jego czcionki. Obrócony tekst pomijamy (null). */
function locate(piece: TextPiece, viewportTransform: number[]) {
  const [, b = 0, c = 0, d = 0, left = 0, baseline = 0] = multiply(
    viewportTransform,
    piece.transform,
  );
  const fontSize = Math.hypot(c, d);
  if (Math.abs(b) > fontSize * 0.01 || Math.abs(c) > fontSize * 0.01) return null;

  const box: Box = {
    left,
    top: baseline - fontSize,
    width: piece.width,
    height: fontSize * LINE_HEIGHT,
  };
  return { box, fontSize };
}

// Jasność względna z normy WCAG dla każdej wartości kanału 0-255.
const LINEAR = Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

/**
 * Stosunek jasności najjaśniejszego do najciemniejszego piksela w prostokącie (1 = jednolity kolor).
 * Zwraca null, gdy prostokąt leży poza stroną.
 */
function contrastRatio(pixels: Pixels, box: Box): number | null {
  const x0 = Math.max(0, Math.floor(box.left));
  const x1 = Math.min(pixels.width, Math.ceil(box.left + box.width));
  const y0 = Math.max(0, Math.floor(box.top));
  const y1 = Math.min(pixels.height, Math.ceil(box.top + box.height));
  if (x1 <= x0 || y1 <= y0) return null;

  let lightest = 0;
  let darkest = 1;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const index = (y * pixels.width + x) * 4;
      const luminance =
        0.2126 * (LINEAR[pixels.data[index] ?? 0] ?? 0) +
        0.7152 * (LINEAR[pixels.data[index + 1] ?? 0] ?? 0) +
        0.0722 * (LINEAR[pixels.data[index + 2] ?? 0] ?? 0);
      lightest = Math.max(lightest, luminance);
      darkest = Math.min(darkest, luminance);
    }
  }
  return (lightest + 0.05) / (darkest + 0.05);
}

/** Prawda, gdy na stronie jest co najmniej kilka znaków, których człowiek nie zobaczy. */
export function hasHiddenText(
  pieces: TextPiece[],
  viewportTransform: number[],
  pixels: Pixels,
): boolean {
  let hidden = 0;

  for (const piece of pieces) {
    const characters = piece.str.trim().length;
    const placed = characters > 0 ? locate(piece, viewportTransform) : null;
    if (!placed) continue;

    const ratio = placed.fontSize < MIN_FONT_SIZE ? 1 : contrastRatio(pixels, placed.box);
    if (ratio === null || ratio < MIN_CONTRAST_RATIO) hidden += characters;
  }

  return hidden >= MIN_HIDDEN_CHARACTERS;
}
