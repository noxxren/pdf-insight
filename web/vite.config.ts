import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages podaje stronę z podfolderu o nazwie repo.
  base: '/pdf-insight/',
  plugins: [react()],
  build: {
    // Dwie strony: aplikacja i strona testowa do ręcznego sprawdzania analizy (test.html).
    rolldownOptions: { input: { main: 'index.html', test: 'test.html' } },
  },
});
