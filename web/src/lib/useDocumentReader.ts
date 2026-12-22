import { useState } from 'react';
import { AppError, type ErrorCode } from './errors';
import { readPdf, type HiddenTextCheck, type PdfDocument } from './readPdf';
import { validateFile } from './validateFile';

export type ReaderState =
  | { status: 'empty' }
  | { status: 'reading'; fileName: string }
  | {
      status: 'ready';
      document: PdfDocument;
      hiddenText: HiddenTextCheck | null;
    }
  | { status: 'error'; code: ErrorCode };

/** Wybór pliku, sprawdzenie go i odczyt tekstu. Zwraca stan ekranu i funkcję do podania plików. */
export function useDocumentReader() {
  const [state, setState] = useState<ReaderState>({ status: 'empty' });

  async function select(files: File[]) {
    const [file] = files;
    if (!file) return;
    if (files.length > 1) {
      setState({ status: 'error', code: 'TOO_MANY_FILES' });
      return;
    }

    setState({ status: 'reading', fileName: file.name });
    try {
      await validateFile(file);
      const { document, hiddenText } = await readPdf(file);
      setState({ status: 'ready', document, hiddenText: null });
      // Sprawdzanie ukrytego tekstu kończy się później. Wynik dla poprzedniego pliku ignorujemy.
      void hiddenText.then((check) =>
        setState((current) =>
          current.status === 'ready' && current.document === document
            ? { ...current, hiddenText: check }
            : current,
        ),
      );
    } catch (error) {
      setState({ status: 'error', code: error instanceof AppError ? error.code : 'READ_FAILED' });
    }
  }

  return { state, select };
}
