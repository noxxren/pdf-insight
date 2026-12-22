import { describe, expect, it } from 'vitest';
import { toAnalysisError } from './claude';

describe('toAnalysisError', () => {
  it.each([408, 409, 429, 500, 502, 529])('uznaje status %i za chwilową awarię', (status) => {
    expect(toAnalysisError({ status }).code).toBe('AI_UNAVAILABLE');
  });

  it.each([400, 401, 403, 404])('uznaje status %i za nasz błąd konfiguracji', (status) => {
    expect(toAnalysisError({ status }).code).toBe('INTERNAL');
  });

  it.each([
    ['błąd sieci bez statusu', new Error('connection reset')],
    ['wartość nie będąca błędem', 'tekst'],
    ['pusta wartość', undefined],
  ])('uznaje za chwilową awarię: %s', (_name, error) => {
    expect(toAnalysisError(error).code).toBe('AI_UNAVAILABLE');
  });
});
