import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages podaje stronę z podfolderu o nazwie repo.
  base: '/pdf-insight/',
  plugins: [react()],
});
