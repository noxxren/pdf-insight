import { createContext, useContext, type ReactNode } from 'react';
import { useApiStatus } from './useApiStatus';

type Value = ReturnType<typeof useApiStatus>;

const ApiStatusContext = createContext<Value | null>(null);

/**
 * Jedno miejsce ze stanem API dla całej strony. Kropkę w nagłówku i wywołanie analizy łączy to, że
 * odpowiedź z limitem zapytań (429) od razu zmienia kolor kropki.
 */
export function ApiStatusProvider({ children }: { children: ReactNode }) {
  const value = useApiStatus();
  return <ApiStatusContext value={value}>{children}</ApiStatusContext>;
}

export function useApiStatusContext(): Value {
  const value = useContext(ApiStatusContext);
  if (!value) throw new Error('Ten komponent musi być wewnątrz ApiStatusProvider');
  return value;
}
