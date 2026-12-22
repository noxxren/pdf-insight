import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY, applyTheme, readStoredTheme, storeTheme } from './theme';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

describe('readStoredTheme', () => {
  it('bez zapamiętanego wyboru zwraca motyw jasny', () => {
    expect(readStoredTheme()).toBe('light');
  });

  it('zwraca zapamiętany motyw ciemny', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    expect(readStoredTheme()).toBe('dark');
  });

  it('traktuje nieznaną wartość jak motyw jasny', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'fioletowy');

    expect(readStoredTheme()).toBe('light');
  });

  it('zwraca motyw jasny, gdy przeglądarka blokuje pamięć', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('zablokowane', 'SecurityError');
    });

    expect(readStoredTheme()).toBe('light');
  });
});

describe('storeTheme', () => {
  it('zapamiętuje wybór', () => {
    storeTheme('dark');

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('nie przerywa działania, gdy przeglądarka blokuje pamięć', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('pełna', 'QuotaExceededError');
    });

    expect(() => storeTheme('dark')).not.toThrow();
  });
});

describe('applyTheme', () => {
  it('ustawia atrybut data-theme na elemencie html', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
