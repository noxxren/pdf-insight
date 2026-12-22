import { useEffect, useState } from 'react';
import { applyTheme, readStoredTheme, storeTheme, type Theme } from './theme';

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readStoredTheme);

  // Po każdej zmianie ustawia motyw na stronie i zapamiętuje wybór.
  useEffect(() => {
    applyTheme(theme);
    storeTheme(theme);
  }, [theme]);

  function toggle() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  return { theme, toggle };
}
