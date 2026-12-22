import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme, readStoredTheme } from './lib/theme';
import './index.css';

applyTheme(readStoredTheme());

const root = document.getElementById('root');
if (!root) throw new Error('Brak elementu #root w test.html');

createRoot(root).render(
  <StrictMode>
    <App testMode />
  </StrictMode>,
);
