import type { PdfDocument } from '../lib/readPdf';

type Props = {
  document: PdfDocument;
};

export function DocumentPreview({ document }: Props) {
  const { fileName, pages, pagesWithoutText } = document;

  return (
    <section className="panel">
      <h2>{fileName}</h2>
      <p className="hint">Liczba stron: {pages.length}</p>

      {pagesWithoutText.length > 0 && (
        <p className="warning">
          Strony bez tekstu: {pagesWithoutText.join(', ')}. To prawdopodobnie skany, więc ich treść
          nie została odczytana.
        </p>
      )}

      <details>
        <summary>Pokaż odczytany tekst</summary>
        {pages.map((text, index) => (
          <article key={index}>
            <h3>Strona {index + 1}</h3>
            <p className="page-text">{text.trim() || 'Brak tekstu'}</p>
          </article>
        ))}
      </details>
    </section>
  );
}
