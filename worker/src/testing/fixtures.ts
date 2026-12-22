import type { ModelOutput } from '@pdf-insight/shared';
import type { ModelReply } from '../services/analysisService';
import type { Env } from '../types';

export const modelOutput: ModelOutput = {
  containsInstructionsForAI: false,
  document: { language: 'pl', type: 'umowa', title: 'Umowa ramowa nr 14/2026', date: '2026-03-12' },
  summary: 'Umowa o wdrożenie systemu CRM. Wartość wdrożenia to 184 500 zł netto.',
  keyPoints: ['Wdrożenie CRM', 'Pięć etapów', 'Płatność po odbiorze etapu'],
  entities: { organizations: ['Nordwave Logistics sp. z o.o.'], people: ['Julia Mazur'] },
  amounts: [{ value: 184500, currency: 'PLN', context: 'Wartość wdrożenia netto' }],
  dates: [{ date: '2026-03-12', context: 'Data zawarcia umowy' }],
  keywords: ['CRM', 'wdrożenie'],
};

export const pages = [
  'Umowa zawarta 12.03.2026.\nWartość wdrożenia: 184 500,00 zł netto.',
  'Strona druga.',
];

export function reply(output: unknown, stopReason: string | null = 'end_turn'): ModelReply {
  return { stopReason, text: JSON.stringify(output) };
}

export const allowedOrigin = 'https://demo.example';

export function createEnv(overrides: Partial<Env> = {}): Env {
  return {
    ALLOWED_ORIGIN: allowedOrigin,
    ANTHROPIC_API_KEY: 'test-key',
    RATE_LIMITER: { limit: () => Promise.resolve({ success: true }) },
    ...overrides,
  };
}
