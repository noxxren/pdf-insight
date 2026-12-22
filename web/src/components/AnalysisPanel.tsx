import { MAX_TEXT_LENGTH, type AnalysisResult } from '@pdf-insight/shared';
import { useEffect, useRef, useState } from 'react';
import { analyzeDocument } from '../api/client';
import { API_ERROR_MESSAGES, analysisErrorMessage, apiStatusAfterError } from '../lib/apiErrors';
import { useApiStatusContext } from '../lib/ApiStatusContext';
import type { HiddenTextCheck, PdfDocument } from '../lib/readPdf';
import { fieldErrorMessage, warningMessage } from '../lib/resultMessages';
import { Findings } from './Findings';

type Props = {
  pdf: PdfDocument;
  /** Wynik sprawdzania tekstu niewidocznego dla człowieka. Null oznacza, że sprawdzanie jeszcze trwa. */
  hiddenText: HiddenTextCheck | null;
};

type State =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; result: AnalysisResult; seconds: number }
  | { status: 'error'; message: string };

function download(fileName: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Wysyła odczytany tekst do analizy AI i pokazuje wynik. Służy do ręcznego sprawdzania analizy. */
export function AnalysisPanel({ pdf, hiddenText }: Props) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const { report } = useApiStatusContext();
  const controller = useRef<AbortController | null>(null);

  // Przy zamknięciu panelu (np. po wybraniu innego pliku) przerywa trwające zapytanie.
  useEffect(() => () => controller.current?.abort(), []);

  async function analyze() {
    const length = pdf.pages.reduce((sum, page) => sum + page.length, 0);
    if (length > MAX_TEXT_LENGTH) {
      setState({ status: 'error', message: API_ERROR_MESSAGES.TEXT_TOO_LONG });
      return;
    }

    const current = new AbortController();
    controller.current = current;
    setState({ status: 'running' });
    const started = performance.now();

    try {
      const result = await analyzeDocument(
        {
          fileName: pdf.fileName,
          pages: pdf.pages,
          hiddenTextPages: hiddenText?.pages ?? [],
        },
        current.signal,
      );
      if (current.signal.aborted) return;
      report('ok');
      setState({ status: 'done', result, seconds: (performance.now() - started) / 1000 });
    } catch (error) {
      if (current.signal.aborted) return;
      report(apiStatusAfterError(error));
      setState({ status: 'error', message: analysisErrorMessage(error) });
    }
  }

  const running = state.status === 'running';
  const json = state.status === 'done' ? JSON.stringify(state.result, null, 2) : '';
  const waiting = hiddenText === null;

  return (
    <>
      <section className="tile" aria-labelledby="analysis-title">
        <h2 id="analysis-title">Analiza AI</h2>
        <p className="hint">
          Po kliknięciu tekst dokumentu zostanie wysłany do API Claude (Anthropic), które zwróci
          podsumowanie i dane w formacie JSON. Analiza trwa zwykle 10 sekund, a najwyżej 30.
        </p>
        <div className="actions">
          <button type="button" disabled={running || waiting} onClick={() => void analyze()}>
            {running ? 'Analizuję…' : 'Analizuj dokument'}
          </button>
          {waiting && (
            <span className="hint">Czekam na sprawdzenie tekstu niewidocznego dla człowieka…</span>
          )}
        </div>
        {state.status === 'error' && (
          <p role="alert" className="error">
            {state.message}
          </p>
        )}
      </section>

      {state.status === 'done' && (
        <>
          <section className="tile" aria-labelledby="summary-title">
            <h2 id="summary-title">Podsumowanie</h2>
            <p className="summary">{state.result.summary}</p>
            <p className="hint">Czas analizy: {state.seconds.toFixed(1).replace('.', ',')} s</p>
          </section>

          <section className="tile" aria-label="Ostrzeżenia i błędy analizy">
            <Findings
              title="Ostrzeżenia analizy"
              tone="warning"
              items={state.result.warnings.map(warningMessage)}
              emptyText="Analiza nie zgłosiła ostrzeżeń."
            />
            <Findings
              title="Błędy odczytu wartości"
              tone="error"
              items={state.result.errors.map(fieldErrorMessage)}
              emptyText="Wszystkie wartości udało się odczytać."
            />
          </section>

          <section className="tile" aria-labelledby="json-title">
            <h2 id="json-title">Wynik w formacie JSON</h2>
            <pre className="json" tabIndex={0}>
              {json}
            </pre>
            <div className="actions">
              <button
                type="button"
                className="button-secondary"
                onClick={() => download(`${pdf.fileName.replace(/\.pdf$/i, '')}.json`, json)}
              >
                Pobierz plik JSON
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
