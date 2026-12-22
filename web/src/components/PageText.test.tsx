import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Block } from '../lib/layout';
import { PageText } from './PageText';

function renderBlocks(blocks: Block[]) {
  return render(<PageText number={3} blocks={blocks} />);
}

describe('PageText', () => {
  it('podpisuje stronę numerem', () => {
    renderBlocks([{ kind: 'paragraph', text: 'Tekst' }]);

    expect(screen.getByRole('heading', { name: 'Strona 3' })).toBeTruthy();
  });

  it('pokazuje, że strona nie ma tekstu', () => {
    renderBlocks([]);

    expect(screen.getByText('Brak tekstu')).toBeTruthy();
  });

  it('wyświetla nagłówek, akapit, punkt listy oraz nagłówek i stopkę strony', () => {
    const { container } = renderBlocks([
      { kind: 'header', text: 'Umowa nr 14/2026' },
      { kind: 'heading', text: '§ 4. Harmonogram' },
      { kind: 'paragraph', text: 'Zwykły akapit.' },
      { kind: 'item', text: '1. Punkt listy' },
      { kind: 'footer', text: 'Strona 3 z 12' },
    ]);

    expect(screen.getByRole('heading', { name: '§ 4. Harmonogram' })).toBeTruthy();
    expect(screen.getByText('Zwykły akapit.')).toBeTruthy();
    expect(container.querySelector('.item')?.textContent).toBe('1. Punkt listy');
    expect(container.querySelectorAll('.page-meta').length).toBe(2);
  });

  describe('tabele', () => {
    const rows = [
      ['Kraj', 'Liczba klientów', 'Udział'],
      ['Polska', '2 140', '58%'],
      ['Niemcy', '520', '17%'],
    ];

    it('pokazuje pierwszy wiersz jako nagłówek, gdy nie ma w nim cyfr', () => {
      renderBlocks([{ kind: 'table', rows }]);

      expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'Kraj',
        'Liczba klientów',
        'Udział',
      ]);
      expect(screen.getAllByRole('row')).toHaveLength(3);
    });

    it('nie robi nagłówka z wiersza z danymi', () => {
      renderBlocks([
        {
          kind: 'table',
          rows: [
            ['E1', '27 675,00 zł'],
            ['E2', '73 800,00 zł'],
          ],
        },
      ]);

      expect(screen.queryAllByRole('columnheader')).toHaveLength(0);
      expect(screen.getAllByRole('row')).toHaveLength(2);
    });

    it('wyrównuje liczby do prawej, a tekst zostawia po lewej', () => {
      renderBlocks([{ kind: 'table', rows }]);

      const cells = screen.getAllByRole('cell');
      expect(cells.find((cell) => cell.textContent === '2 140')?.className).toBe('num');
      expect(cells.find((cell) => cell.textContent === '58%')?.className).toBe('num');
      expect(cells.find((cell) => cell.textContent === 'Polska')?.className).toBe('');
    });

    it('pozwala przewijać szeroką tabelę z klawiatury', () => {
      renderBlocks([{ kind: 'table', rows }]);

      const region = screen.getByRole('region', { name: 'Tabela z dokumentu' });
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(within(region).getByRole('table')).toBeTruthy();
    });
  });

  it('wyświetla treść dokumentu jako tekst, a nie jako HTML', () => {
    const hostile = '<img src=x onerror=alert(1)><b>pogrubione</b>';
    const { container } = renderBlocks([
      { kind: 'paragraph', text: hostile },
      { kind: 'heading', text: hostile },
      { kind: 'table', rows: [[hostile, hostile]] },
    ]);

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('<b>pogrubione</b>');
  });
});
