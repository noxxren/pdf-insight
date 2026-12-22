import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Bez globalnych funkcji Vitest Testing Library nie sprząta sama, więc robimy to po każdym teście.
afterEach(cleanup);
