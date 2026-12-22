import type { HiddenTextCheck, PdfDocument } from '../lib/readPdf';
import { HIDDEN_TEXT_UNCHECKED_MESSAGE, warningMessage } from '../lib/resultMessages';
import { Findings } from './Findings';
import { PageText } from './PageText';

type Props = {
  document: PdfDocument;
  /** Wynik sprawdzania tekstu niewidocznego dla człowieka. Null oznacza, że sprawdzanie jeszcze trwa. */
  hiddenText: HiddenTextCheck | null;
};

/** Wynik odczytu w trzech kafelkach: tytuł, ostrzeżenia i błędy oraz treść dokumentu. */
export function DocumentPreview({ document, hiddenText }: Props) {
  const { fileName, pages, pagesWithoutText, layout } = document;

  const warnings: string[] = [];
  if (pagesWithoutText.length > 0) {
    warnings.push(
      warningMessage({ code: 'PAGES_WITHOUT_TEXT', detail: pagesWithoutText.join(', ') }),
    );
  }
  if (hiddenText && hiddenText.pages.length > 0) {
    warnings.push(warningMessage({ code: 'HIDDEN_TEXT', detail: hiddenText.pages.join(', ') }));
  }
  if (hiddenText?.failed) warnings.push(HIDDEN_TEXT_UNCHECKED_MESSAGE);

  // Błędy analizy dojdą razem z jej wynikiem (pi-004). Odczyt pliku, który się nie udał, pokazuje App.
  const errors: string[] = [];

  return (
    <>
      <section className="tile" aria-labelledby="document-title">
        <h2 id="document-title">{fileName}</h2>
        <p className="hint">Liczba stron: {pages.length}</p>
      </section>

      <section className="tile" aria-label="Ostrzeżenia i błędy">
        <Findings
          title="Ostrzeżenia"
          tone="warning"
          items={warnings}
          emptyText="Nie wykryto żadnych zagrożeń."
          pendingText={hiddenText === null ? 'trwa sprawdzanie tekstu niewidocznego…' : undefined}
        />
        <Findings title="Błędy" tone="error" items={errors} emptyText="Nie wykryto błędów." />
      </section>

      <section className="tile" aria-labelledby="document-content">
        <h2 id="document-content">Treść dokumentu</h2>
        {pages.map((_, index) => (
          <PageText key={index} number={index + 1} blocks={layout[index] ?? []} />
        ))}
      </section>
    </>
  );
}
