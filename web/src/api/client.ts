const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8787';

/** Kończy się bez wartości, gdy API działa. W przeciwnym razie rzuca błąd. */
export async function checkHealth(signal: AbortSignal): Promise<void> {
  const response = await fetch(`${API_URL}/health`, { signal });
  if (!response.ok) throw new Error(`API odpowiedziało kodem ${response.status}`);
}
