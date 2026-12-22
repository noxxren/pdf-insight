import { describe, expect, it } from 'vitest';
import { MAX_FILE_SIZE, validateFile } from './validateFile';

function createFile(content: BlobPart, name = 'plik.pdf') {
  return new File([content], name);
}

/** Zaczyna się jak PDF, a resztę do podanego rozmiaru wypełniają zera. */
function createPdfOfSize(size: number) {
  const bytes = new Uint8Array(size);
  bytes.set(new TextEncoder().encode('%PDF-1.7'));
  return createFile(bytes);
}

describe('validateFile', () => {
  it('przyjmuje PDF', async () => {
    await expect(validateFile(createFile('%PDF-1.7 treść'))).resolves.toBeUndefined();
  });

  it('przyjmuje PDF o rozmiarze równym limitowi', async () => {
    await expect(validateFile(createPdfOfSize(MAX_FILE_SIZE))).resolves.toBeUndefined();
  });

  it('odrzuca plik większy niż limit', async () => {
    await expect(validateFile(createPdfOfSize(MAX_FILE_SIZE + 1))).rejects.toMatchObject({
      code: 'FILE_TOO_LARGE',
    });
  });

  it('odrzuca pusty plik', async () => {
    await expect(validateFile(createFile(''))).rejects.toMatchObject({ code: 'EMPTY_FILE' });
  });

  it('odrzuca inny plik, nawet z rozszerzeniem .pdf', async () => {
    await expect(validateFile(createFile('zwykły tekst'))).rejects.toMatchObject({
      code: 'NOT_PDF',
    });
  });
});
