import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../lib/theme';
import { ThemeToggle } from './ThemeToggle';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('ThemeToggle', () => {
  it('domyślnie jest motyw jasny, a przycisk proponuje tryb ciemny', () => {
    render(<ThemeToggle />);

    expect(screen.getByRole('button', { name: 'Tryb ciemny' })).toBeTruthy();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('przełącza na tryb ciemny i zmienia podpis przycisku na akcję odwrotną', async () => {
    render(<ThemeToggle />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Tryb ciemny' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Tryb jasny' })).toBeTruthy();
  });

  it('wraca do trybu jasnego po drugim kliknięciu', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(screen.getByRole('button', { name: 'Tryb ciemny' }));
    await user.click(screen.getByRole('button', { name: 'Tryb jasny' }));

    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('zapamiętuje wybór, żeby zadziałał po odświeżeniu strony', async () => {
    render(<ThemeToggle />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Tryb ciemny' }));

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('startuje w zapamiętanym motywie ciemnym', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    render(<ThemeToggle />);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Tryb jasny' })).toBeTruthy();
  });

  it('działa z klawiatury', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.tab();
    await user.keyboard('{Enter}');

    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('ikona jest ukryta przed czytnikiem ekranu, więc nazwę przycisku tworzy tylko tekst', () => {
    const { container } = render(<ThemeToggle />);

    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
