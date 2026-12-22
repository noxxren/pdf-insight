import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';

type Props = {
  disabled: boolean;
  onSelect: (files: File[]) => void;
};

export function Dropzone({ disabled, onSelect }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleDragOver(event: DragEvent) {
    // Bez tego przeglądarka otworzy upuszczony plik zamiast przekazać go aplikacji.
    event.preventDefault();
    setIsDragging(!disabled);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    if (!disabled) onSelect(Array.from(event.dataTransfer.files));
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onSelect(Array.from(event.target.files ?? []));
    // Pozwala wybrać ten sam plik drugi raz.
    event.target.value = '';
  }

  return (
    <section
      className={isDragging ? 'tile dropzone dropzone-active' : 'tile dropzone'}
      aria-label="Wgrywanie pliku"
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <p>Przeciągnij PDF tutaj albo</p>
      <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()}>
        Wybierz plik
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        aria-label="Plik PDF"
        hidden
        onChange={handleChange}
      />
      <p className="hint">Jeden plik PDF, maksymalnie 10 MB</p>
      <p className="hint notice">
        Tekst dokumentu zostanie wysłany do API Claude (Anthropic) w celu analizy.
      </p>
    </section>
  );
}
