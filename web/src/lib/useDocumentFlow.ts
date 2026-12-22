import { MAX_TEXT_LENGTH, type AnalysisResult } from '@pdf-insight/shared';
import { useEffect, useRef, useState } from 'react';
import { analyzeDocument } from '../api/client';
import { API_ERROR_MESSAGES, analysisErrorMessage, apiStatusAfterError } from './apiErrors';
import { useApiStatusContext } from './ApiStatusContext';
import { AppError, type ErrorCode } from './errors';
import { readPdf, type HiddenTextCheck, type PdfDocument } from './readPdf';
import { validateFile } from './validateFile';

export type AnalysisState =
  | { status: 'running' }
  | { status: 'done'; result: AnalysisResult; seconds: number }
  | { status: 'failed'; message: string; retryable: boolean };

export type FlowState =
  | { status: 'empty' }
  | { status: 'reading'; fileName: string }
  | { status: 'error'; code: ErrorCode }
  | {
      status: 'ready';
      document: PdfDocument;
      /** Wynik sprawdzania tekstu niewidocznego dla człowieka. Null oznacza, że trwa. */
      hiddenText: HiddenTextCheck | null;
      analysis: AnalysisState;
    };

/**
 * Cały przepływ strony: wybór pliku, odczyt tekstu i od razu analiza AI. Analiza startuje z funkcji
 * wywołanej po wyborze pliku, a nie z efektu, więc jedno wgranie to dokładnie jedno żądanie.
 */
export function useDocumentFlow() {
  const [state, setState] = useState<FlowState>({ status: 'empty' });
  const { report } = useApiStatusContext();
  const controller = useRef<AbortController | null>(null);

  // Po zamknięciu strony przerywa trwające zapytanie.
  useEffect(() => () => controller.current?.abort(), []);

  /** Zmienia stan analizy, o ile użytkownik nie wybrał w międzyczasie innego pliku. */
  function setAnalysis(document: PdfDocument, analysis: AnalysisState) {
    setState((current) =>
      current.status === 'ready' && current.document === document
        ? { ...current, analysis }
        : current,
    );
  }

  function analyze(document: PdfDocument) {
    controller.current?.abort();

    const length = document.pages.reduce((sum, page) => sum + page.length, 0);
    if (length > MAX_TEXT_LENGTH) {
      // Ponowienie nic by nie zmieniło, bo tekst dokumentu jest ten sam.
      setAnalysis(document, {
        status: 'failed',
        message: API_ERROR_MESSAGES.TEXT_TOO_LONG,
        retryable: false,
      });
      return;
    }

    const current = new AbortController();
    controller.current = current;
    setAnalysis(document, { status: 'running' });
    const started = performance.now();

    analyzeDocument({ fileName: document.fileName, pages: document.pages }, current.signal).then(
      (result) => {
        if (current.signal.aborted) return;
        report('ok');
        setAnalysis(document, {
          status: 'done',
          result,
          seconds: (performance.now() - started) / 1000,
        });
      },
      (error: unknown) => {
        if (current.signal.aborted) return;
        report(apiStatusAfterError(error));
        setAnalysis(document, {
          status: 'failed',
          message: analysisErrorMessage(error),
          retryable: true,
        });
      },
    );
  }

  async function select(files: File[]) {
    const [file] = files;
    if (!file) return;
    if (files.length > 1) {
      setState({ status: 'error', code: 'TOO_MANY_FILES' });
      return;
    }

    // Nowy wybór kończy trwającą analizę poprzedniego pliku, także gdy nowy plik się nie wczyta.
    controller.current?.abort();
    setState({ status: 'reading', fileName: file.name });
    try {
      await validateFile(file);
      const { document, hiddenText } = await readPdf(file);
      setState({ status: 'ready', document, hiddenText: null, analysis: { status: 'running' } });
      // Sprawdzanie ukrytego tekstu kończy się później. Wynik dla poprzedniego pliku ignorujemy.
      void hiddenText.then((check) =>
        setState((current) =>
          current.status === 'ready' && current.document === document
            ? { ...current, hiddenText: check }
            : current,
        ),
      );
      analyze(document);
    } catch (error) {
      setState({ status: 'error', code: error instanceof AppError ? error.code : 'READ_FAILED' });
    }
  }

  /** Ponawia analizę tego samego dokumentu, bez ponownego wgrywania pliku. */
  function retry() {
    if (state.status === 'ready') analyze(state.document);
  }

  return { state, select, retry };
}
