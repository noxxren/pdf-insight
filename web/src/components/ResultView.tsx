import type { ReactNode } from 'react';
import type { AnalysisResult } from '@pdf-insight/shared';
import { formatAmount, formatDate } from '../lib/format';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="result-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

const Empty = () => <p className="hint">Brak w dokumencie.</p>;

/** Wynik analizy w czytelnej postaci. Wszystkie wartości z dokumentu są wstawiane jako tekst. */
export function ResultView({ result }: { result: AnalysisResult }) {
  const { document, summary, keyPoints, entities, amounts, dates, keywords } = result;

  return (
    <>
      <Section title="Podsumowanie">
        <p className="summary">{summary}</p>
      </Section>

      <Section title="Dokument">
        <dl className="facts">
          <dt>Typ</dt>
          <dd>{document.type}</dd>
          <dt>Język</dt>
          <dd>{document.language ?? 'nie rozpoznano'}</dd>
          <dt>Tytuł</dt>
          <dd>{document.title ?? 'brak'}</dd>
          <dt>Data</dt>
          <dd>{document.date ? formatDate(document.date) : 'brak'}</dd>
        </dl>
      </Section>

      <Section title="Najważniejsze punkty">
        <ul>
          {keyPoints.map((point, index) => (
            <li key={index}>{point}</li>
          ))}
        </ul>
      </Section>

      <Section title="Organizacje i osoby">
        <h4>Organizacje</h4>
        {entities.organizations.length === 0 ? (
          <Empty />
        ) : (
          <ul>
            {entities.organizations.map((name, index) => (
              <li key={index}>{name}</li>
            ))}
          </ul>
        )}
        <h4>Osoby</h4>
        {entities.people.length === 0 ? (
          <Empty />
        ) : (
          <ul>
            {entities.people.map((name, index) => (
              <li key={index}>{name}</li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Kwoty">
        {amounts.length === 0 ? (
          <Empty />
        ) : (
          <div className="table-wrap" role="region" aria-label="Kwoty z dokumentu" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Kwota</th>
                  <th scope="col">Czego dotyczy</th>
                </tr>
              </thead>
              <tbody>
                {amounts.map((amount, index) => (
                  <tr key={index}>
                    <td className="num">{formatAmount(amount.value, amount.currency)}</td>
                    <td>{amount.context}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Daty">
        {dates.length === 0 ? (
          <Empty />
        ) : (
          <div className="table-wrap" role="region" aria-label="Daty z dokumentu" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Czego dotyczy</th>
                </tr>
              </thead>
              <tbody>
                {dates.map((entry, index) => (
                  <tr key={index}>
                    <td className="num">{formatDate(entry.date)}</td>
                    <td>{entry.context}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Słowa kluczowe">
        {keywords.length === 0 ? (
          <Empty />
        ) : (
          <ul className="chips">
            {keywords.map((keyword, index) => (
              <li key={index}>{keyword}</li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
