export type Theme = 'light' | 'dark';

/** Pod tym kluczem zapamiętujemy wybór. Ten sam klucz jest w skrypcie w index.html (pilnuje tego test). */
export const THEME_STORAGE_KEY = 'pdf-insight-theme';

/** Zapamiętany motyw. Bez wyboru, a także gdy przeglądarka blokuje pamięć, jest jasny. */
export function readStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Pamięć może być zablokowana (np. tryb prywatny). Motyw działa wtedy do zamknięcia karty.
  }
}

/** Ustawia motyw na całej stronie. Kolory zależą od atrybutu data-theme na elemencie <html>. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
