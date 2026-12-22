import type { Block } from '../lib/layout';

type Props = {
  number: number;
  blocks: Block[];
};

const NUMERIC = /^[+−-]?[\d\s.,]+(%|\s?(zł|PLN|EUR|USD|pp|h|dni|mies\.?))?$/;

/** Pierwszy wiersz jest nagłówkiem, gdy nie ma w nim cyfr, a w pozostałych są. */
function hasHeaderRow(rows: string[][]): boolean {
  const [first, ...rest] = rows;
  return (
    first !== undefined &&
    !first.some((cell) => /\d/.test(cell)) &&
    rest.some((row) => row.some((cell) => /\d/.test(cell)))
  );
}

function Table({ rows }: { rows: string[][] }) {
  const header = hasHeaderRow(rows);
  const [first = [], ...body] = header ? rows : [[], ...rows];

  return (
    // Tabela może być szersza niż ekran, więc przewija się w bok także z klawiatury.
    <div className="table-wrap" role="region" aria-label="Tabela z dokumentu" tabIndex={0}>
      <table>
        {header && (
          <thead>
            <tr>
              {first.map((cell, index) => (
                <th key={index} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {body.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => (
                <td key={index} className={NUMERIC.test(cell) ? 'num' : undefined}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'heading':
      return <h4>{block.text}</h4>;
    case 'paragraph':
      return <p>{block.text}</p>;
    case 'item':
      return <p className="item">{block.text}</p>;
    case 'table':
      return <Table rows={block.rows} />;
    case 'header':
    case 'footer':
      return <p className="page-meta">{block.text}</p>;
  }
}

/** Jedna strona dokumentu jako czytelny tekst. Treść z PDF jest zawsze wstawiana jako tekst, nigdy jako HTML. */
export function PageText({ number, blocks }: Props) {
  return (
    <article className="page-text">
      <h3>Strona {number}</h3>
      {blocks.length === 0 ? (
        <p className="hint">Brak tekstu</p>
      ) : (
        blocks.map((block, index) => <BlockView key={index} block={block} />)
      )}
    </article>
  );
}
