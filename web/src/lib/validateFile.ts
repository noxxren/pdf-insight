import { AppError } from './errors';

export const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Podpis PDF bywa poprzedzony kilkoma innymi bajtami, dlatego szukamy go w pierwszym kilobajcie.
const HEADER_LENGTH = 1024;

/** Rzuca AppError, gdy pliku nie warto czytać. */
export async function validateFile(file: File): Promise<void> {
  if (file.size === 0) throw new AppError('EMPTY_FILE');
  if (file.size > MAX_FILE_SIZE) throw new AppError('FILE_TOO_LARGE');

  const header = await file.slice(0, HEADER_LENGTH).text();
  if (!header.includes('%PDF-')) throw new AppError('NOT_PDF');
}
