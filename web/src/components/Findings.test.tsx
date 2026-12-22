import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Findings } from './Findings';

const base = { title: 'Ostrzeżenia', tone: 'warning', emptyText: 'Nic nie wykryto.' } as const;

describe('Findings', () => {
  it('podaje w nawiasie liczbę wykrytych problemów', () => {
    render(<Findings {...base} items={['Pierwszy', 'Drugi', 'Trzeci']} />);

    expect(screen.getByText('Ostrzeżenia (3)')).toBeTruthy();
  });

  it('pokazuje każdy problem jako osobny punkt listy', () => {
    render(<Findings {...base} items={['Pierwszy', 'Drugi']} />);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Pierwszy',
      'Drugi',
    ]);
  });

  it('jest rozwinięte, gdy coś wykryto', () => {
    const { container } = render(<Findings {...base} items={['Pierwszy']} />);

    expect(container.querySelector('details')?.open).toBe(true);
  });

  it('jest zwinięte i pokazuje komunikat, gdy niczego nie wykryto', () => {
    const { container } = render(<Findings {...base} items={[]} />);

    expect(screen.getByText('Ostrzeżenia (0)')).toBeTruthy();
    expect(container.querySelector('details')?.open).toBe(false);
    expect(screen.getByText('Nic nie wykryto.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('rozwija się samo, gdy problem pojawi się później', () => {
    const { container, rerender } = render(<Findings {...base} items={[]} />);

    rerender(<Findings {...base} items={['Nowy']} />);

    expect(container.querySelector('details')?.open).toBe(true);
    expect(screen.getByText('Ostrzeżenia (1)')).toBeTruthy();
  });

  it('dopisuje informację o trwającym sprawdzaniu i zostawia znalezione wpisy', () => {
    render(<Findings {...base} items={['Pierwszy']} pendingText="trwa sprawdzanie…" />);

    expect(screen.getByText(/trwa sprawdzanie…/)).toBeTruthy();
    expect(screen.getByText('Pierwszy')).toBeTruthy();
  });

  it('nie dopisuje nic, gdy nic nie trwa', () => {
    render(<Findings {...base} items={[]} />);

    expect(screen.queryByText(/trwa sprawdzanie/)).toBeNull();
  });

  it('rozróżnia ostrzeżenia i błędy klasą', () => {
    const { container } = render(<Findings {...base} tone="error" title="Błędy" items={[]} />);

    expect(container.querySelector('details')?.className).toContain('findings-error');
  });
});
