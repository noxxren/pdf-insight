import type { AnalysisResult } from '@pdf-insight/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { analysisResult } from '../testing/fixtures';
import { ResultView } from './ResultView';

const empty: AnalysisResult = {
  ...analysisResult,
  document: { ...analysisResult.document, language: null, title: null, date: null },
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
};

describe('ResultView', () => {
  it('pokazuje wszystkie sekcje z danymi', () => {
    render(<ResultView result={analysisResult} />);

    for (const title of [
      'Podsumowanie',
      'Dokument',
      'Najważniejsze punkty',
      'Organizacje i osoby',
      'Kwoty',
      'Daty',
      'Słowa kluczowe',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeTruthy();
    }
  });

  it('opisuje dokument: typ, język, tytuł i datę w polskim zapisie', () => {
    render(<ResultView result={analysisResult} />);

    expect(screen.getByText('umowa')).toBeTruthy();
    expect(screen.getByText('pl')).toBeTruthy();
    expect(screen.getByText('Umowa ramowa nr 14/2026')).toBeTruthy();
    expect(screen.getByText('12 marca 2026')).toBeTruthy();
  });

  it('zapisuje kwoty z walutą i kontekstem, a liczby wyrównuje do prawej', () => {
    render(<ResultView result={analysisResult} />);

    const amount = screen.getByText(/184\s500,00\s*zł/);
    expect(amount.className).toBe('num');
    expect(screen.getByText('wynagrodzenie za wdrożenie, netto')).toBeTruthy();
  });

  it('pokazuje punkty, podmioty i słowa kluczowe jako listy', () => {
    render(<ResultView result={analysisResult} />);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(
      expect.arrayContaining(['Abonament miesięczny', 'Julia Mazur', 'SaaS']),
    );
  });

  it('pisze „Brak w dokumencie”, gdy sekcja jest pusta, zamiast ją ukrywać', () => {
    render(<ResultView result={empty} />);

    // Organizacje, osoby, kwoty, daty i słowa kluczowe.
    expect(screen.getAllByText('Brak w dokumencie.')).toHaveLength(5);
  });

  it('opisuje brakujący język, tytuł i datę słowami, a nie pustym polem', () => {
    render(<ResultView result={empty} />);

    expect(screen.getByText('nie rozpoznano')).toBeTruthy();
    expect(screen.getAllByText('brak')).toHaveLength(2);
  });

  it('wstawia treść wyniku jako tekst, a nie jako HTML', () => {
    const hostile = '<img src=x onerror=alert(1)><b>pogrubione</b>';
    const { container } = render(
      <ResultView
        result={{
          ...analysisResult,
          summary: hostile,
          keyPoints: [hostile, hostile, hostile],
          keywords: [hostile],
          amounts: [{ value: 1, currency: 'PLN', context: hostile }],
        }}
      />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('<b>pogrubione</b>');
  });

  it('pozwala przewijać szerokie tabele z klawiatury', () => {
    render(<ResultView result={analysisResult} />);

    expect(screen.getByRole('region', { name: 'Kwoty z dokumentu' }).getAttribute('tabindex')).toBe(
      '0',
    );
    expect(screen.getByRole('region', { name: 'Daty z dokumentu' }).getAttribute('tabindex')).toBe(
      '0',
    );
  });
});
