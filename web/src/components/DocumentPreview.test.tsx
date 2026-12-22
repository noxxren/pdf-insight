import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PdfDocument } from '../lib/readPdf';
import { pdfDocument } from '../testing/fixtures';
import { DocumentPreview } from './DocumentPreview';

function renderPreview(
  document: PdfDocument = pdfDocument,
  hiddenTextPages: number[] | null = [],
  failed = false,
) {
  const hiddenText = hiddenTextPages === null ? null : { pages: hiddenTextPages, failed };
  return render(<DocumentPreview document={document} hiddenText={hiddenText} />);
}

describe('DocumentPreview', () => {
  it('pokazuje nazwę pliku i liczbę stron', () => {
    renderPreview();

    expect(screen.getByRole('heading', { name: 'umowa.pdf' })).toBeTruthy();
    expect(screen.getByText('Liczba stron: 3')).toBeTruthy();
  });

  describe('ostrzeżenia', () => {
    it('liczy w nawiasie ostrzeżenia z odczytu pliku', () => {
      renderPreview({ ...pdfDocument, pagesWithoutText: [2, 11] });

      expect(screen.getByText('Ostrzeżenia (1)')).toBeTruthy();
      expect(screen.getByText(/Strony bez tekstu: 2, 11\./)).toBeTruthy();
    });

    it('dolicza ostrzeżenie o tekście niewidocznym dla człowieka i podaje strony', () => {
      renderPreview(pdfDocument, [4, 7]);

      expect(screen.getByText('Ostrzeżenia (2)')).toBeTruthy();
      expect(screen.getByText(/Strony z tekstem niewidocznym dla człowieka: 4, 7\./)).toBeTruthy();
    });

    it('ostrzega, gdy nie udało się sprawdzić tekstu niewidocznego, zamiast mówić, że jest dobrze', () => {
      renderPreview({ ...pdfDocument, pagesWithoutText: [] }, [], true);

      expect(screen.getByText('Ostrzeżenia (1)')).toBeTruthy();
      expect(
        screen.getByText(/Nie udało się sprawdzić, czy w pliku jest tekst niewidoczny/),
      ).toBeTruthy();
      expect(screen.queryByText('Nie wykryto żadnych zagrożeń.')).toBeNull();
    });

    it('pokazuje i znalezione strony, i informację o nieudanym sprawdzeniu pozostałych', () => {
      renderPreview(pdfDocument, [4], true);

      expect(screen.getByText('Ostrzeżenia (3)')).toBeTruthy();
      expect(screen.getByText(/Strony z tekstem niewidocznym dla człowieka: 4\./)).toBeTruthy();
    });

    it('pokazuje zero i komunikat, gdy niczego nie wykryto', () => {
      renderPreview({ ...pdfDocument, pagesWithoutText: [] }, []);

      expect(screen.getByText('Ostrzeżenia (0)')).toBeTruthy();
      expect(screen.getByText('Nie wykryto żadnych zagrożeń.')).toBeTruthy();
    });

    it('mówi, że sprawdza ukryty tekst, dopóki wynik nie jest znany, i nie liczy go jeszcze', () => {
      renderPreview(pdfDocument, null);

      expect(screen.getByText(/trwa sprawdzanie tekstu niewidocznego/)).toBeTruthy();
      expect(screen.getByText('Ostrzeżenia (1)')).toBeTruthy();
      expect(screen.queryByText(/Strony z tekstem niewidocznym/)).toBeNull();
    });

    it('nie mówi o sprawdzaniu, gdy wynik jest już znany', () => {
      renderPreview(pdfDocument, []);

      expect(screen.queryByText(/trwa sprawdzanie/)).toBeNull();
    });
  });

  it('pokazuje sekcję błędów z licznikiem', () => {
    renderPreview();

    expect(screen.getByText('Błędy (0)')).toBeTruthy();
    expect(screen.getByText('Nie wykryto błędów.')).toBeTruthy();
  });

  it('dzieli wynik na trzy kafelki: tytuł, ostrzeżenia i błędy oraz treść', () => {
    const { container } = renderPreview();

    const tiles = container.querySelectorAll('section.tile');
    expect(tiles).toHaveLength(3);
    expect(
      within(tiles[0] as HTMLElement).getByRole('heading', { name: 'umowa.pdf' }),
    ).toBeTruthy();
    expect(within(tiles[1] as HTMLElement).getByText('Ostrzeżenia (1)')).toBeTruthy();
    expect(within(tiles[1] as HTMLElement).getByText('Błędy (0)')).toBeTruthy();
    expect(
      within(tiles[2] as HTMLElement).getByRole('heading', { name: 'Treść dokumentu' }),
    ).toBeTruthy();
  });

  it('nie miesza ostrzeżeń z treścią ani tytułem', () => {
    const { container } = renderPreview();
    const [title, findings, content] = Array.from(
      container.querySelectorAll('section.tile'),
    ) as HTMLElement[];

    expect(title?.textContent).not.toContain('Ostrzeżenia');
    expect(content?.textContent).not.toContain('Ostrzeżenia');
    expect(findings?.textContent).not.toContain('Umowa ramowa nr 14/2026');
  });

  it('od razu pokazuje sformatowany tekst stron, bez rozwijania', () => {
    renderPreview();

    expect(screen.getByRole('heading', { name: 'Strona 1' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: '§ 1. Przedmiot umowy' })).toBeTruthy();
    expect(screen.getByText('Umowa ramowa nr 14/2026')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Strona 3' })).toBeTruthy();
    expect(screen.getByText('Brak tekstu')).toBeTruthy();
  });

  it('pokazuje stronę bez podziału tekstu jako pustą', () => {
    renderPreview({ ...pdfDocument, layout: [] });

    expect(screen.getAllByText('Brak tekstu')).toHaveLength(3);
  });
});
