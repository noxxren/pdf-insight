type Props = {
  title: string;
  tone: 'warning' | 'error';
  items: string[];
  /** Tekst, gdy nic nie wykryto. */
  emptyText: string;
  /** Dopisek, gdy część sprawdzeń jeszcze trwa. Wpisy już znalezione zostają widoczne. */
  pendingText?: string;
};

/** Zwijana lista wykrytych problemów z liczbą w nawiasie. Rozwinięta, gdy coś znaleziono. */
export function Findings({ title, tone, items, emptyText, pendingText }: Props) {
  return (
    <details className={`findings findings-${tone}`} open={items.length > 0}>
      <summary>
        {title} ({items.length}){pendingText && <span className="hint"> · {pendingText}</span>}
      </summary>
      {items.length === 0 ? (
        <p className="hint">{emptyText}</p>
      ) : (
        <ul>
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </details>
  );
}
