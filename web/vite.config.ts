import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { cspPlugin } from './csp';

export default defineConfig(({ mode }) => {
  // Ten sam adres API co w aplikacji (api/client.ts), żeby polityka pozwalała na połączenie z nim.
  const apiUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL ?? 'http://localhost:8787';

  return {
    // GitHub Pages podaje stronę z podfolderu o nazwie repo.
    base: '/pdf-insight/',
    plugins: [react(), cspPlugin(apiUrl)],
  };
});
