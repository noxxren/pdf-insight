import { useMemo } from 'react';
import { buildFinalResult, browserWarnings, mergeWarnings } from '../lib/finalResult';
import { downloadJson } from '../lib/download';
import type { AnalysisState } from '../lib/useDocumentFlow';
import type { HiddenTextCheck, PdfDocument } from '../lib/readPdf';
import { fieldErrorMessage, warningMessage } from '../lib/resultMessages';
import { Findings } from './Findings';
import { PageText } from './PageText';
import { ResultView } from './ResultView';

type Props = {
  document: PdfDocument;
  hiddenText: HiddenTextCheck | null;
  analysis: AnalysisState;
  onRetry: () => void;
};

/** Ekran po wgraniu pliku: tytuł, ostrzeżenia i błędy, wynik, podgląd JSON i tekst dokumentu. */
export function ResultScreen({ document, hiddenText, analysis, onRetry }: Props) {
  const { fileName, pages, layout } = document;

  // Wynik, który widzi i pobiera użytkownik: odpowiedź Workera plus ostrzeżenia przeglądarki.
  const final = useMemo(
    () =>
      analysis.status === 'done' ? buildFinalResult(analysis.result, document, hiddenText) : null,
    [analysis, document, hiddenText],
  );

  const warnings = final?.warnings ?? mergeWarnings([], browserWarnings(document, hiddenText));
  const pending = [
    analysis.status === 'running' ? 'trwa analiza' : null,
    hiddenText === null ? 'trwa sprawdzanie tekstu niewidocznego' : null,
  ].filter((reason) => reason !== null);

  return (
    <>
      <section className="tile" aria-labelledby="document-title">
        <h2 id="document-title">{fileName}</h2>
        <p className="hint">Liczba stron: {pages.length}</p>
        <div className="actions">
          <button
            type="button"
            className="button-secondary"
            // Plik ma zawierać też wynik sprawdzania tekstu niewidocznego, więc czekamy na jego koniec.
            disabled={final === null || hiddenText === null}
            onClick={() => final && downloadJson(fileName, final)}
          >
            Pobierz JSON
          </button>
        </div>
      </section>

      <section className="tile" aria-label="Ostrzeżenia i błędy">
        <Findings
          title="Ostrzeżenia"
          tone="warning"
          items={warnings.map(warningMessage)}
          emptyText="Nie wykryto żadnych zagrożeń."
          pendingText={pending.length > 0 ? `${pending.join(', ')}…` : undefined}
        />
        <Findings
          title="Błędy"
          tone="error"
          items={final?.errors.map(fieldErrorMessage) ?? []}
          emptyText="Nie wykryto błędów."
        />
      </section>

      <section className="tile" aria-labelledby="result-title">
        <h2 id="result-title">Wynik analizy</h2>
        {analysis.status === 'running' && (
          <p role="status" className="hint">
            Analizuję dokument, to potrwa do 30 sekund…
          </p>
        )}
        {analysis.status === 'failed' && (
          <>
            <p role="alert" className="error">
              {analysis.message}
            </p>
            {analysis.retryable && (
              <div className="actions">
                <button type="button" onClick={onRetry}>
                  Spróbuj ponownie
                </button>
              </div>
            )}
          </>
        )}
        {final && analysis.status === 'done' && (
          <>
            <p className="hint">Czas analizy: {analysis.seconds.toFixed(1).replace('.', ',')} s</p>
            <ResultView result={final} />
          </>
        )}
      </section>

      {final && (
        <section className="tile" aria-labelledby="json-title">
          <details>
            <summary id="json-title">Podgląd JSON</summary>
            <pre className="json" tabIndex={0}>
              {JSON.stringify(final, null, 2)}
            </pre>
          </details>
        </section>
      )}

      <section className="tile" aria-labelledby="document-content">
        <details>
          <summary id="document-content">Tekst dokumentu</summary>
          {pages.map((_, index) => (
            <PageText key={index} number={index + 1} blocks={layout[index] ?? []} />
          ))}
        </details>
      </section>
    </>
  );
}
