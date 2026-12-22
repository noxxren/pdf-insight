import { ERROR_CODES } from '@pdf-insight/shared';
import { describe, expect, it } from 'vitest';
import { ApiError, InvalidResponseError } from '../api/client';
import { API_ERROR_MESSAGES, analysisErrorMessage, apiStatusAfterError } from './apiErrors';

describe('API_ERROR_MESSAGES', () => {
  it.each(ERROR_CODES)('ma polski komunikat dla kodu %s', (code) => {
    expect(API_ERROR_MESSAGES[code].length).toBeGreaterThan(10);
  });

  it('podaje limit znaków w komunikacie o za długim dokumencie', () => {
    expect(API_ERROR_MESSAGES.TEXT_TOO_LONG).toMatch(/23\s000 znaków/);
  });

  it('podaje limit zapytań w komunikacie o ich przekroczeniu', () => {
    expect(API_ERROR_MESSAGES.RATE_LIMITED).toContain('3 na minutę');
  });
});

describe('analysisErrorMessage', () => {
  it('zamienia kod z odpowiedzi Workera na komunikat', () => {
    expect(analysisErrorMessage(new ApiError(429, 'RATE_LIMITED'))).toBe(
      API_ERROR_MESSAGES.RATE_LIMITED,
    );
    expect(analysisErrorMessage(new ApiError(422, 'AI_REFUSED'))).toBe(
      API_ERROR_MESSAGES.AI_REFUSED,
    );
  });

  it('daje ogólny komunikat o błędzie serwera, gdy odpowiedź nie ma kodu', () => {
    expect(analysisErrorMessage(new ApiError(500))).toBe(API_ERROR_MESSAGES.INTERNAL);
  });

  it('opisuje odpowiedź w nieoczekiwanym formacie', () => {
    expect(analysisErrorMessage(new InvalidResponseError())).toMatch(/nieoczekiwanym formacie/);
  });

  it('opisuje brak połączenia dla błędu sieci i nie ujawnia jego treści', () => {
    const message = analysisErrorMessage(new TypeError('Failed to fetch'));

    expect(message).toMatch(/połączyć z serwerem/);
    expect(message).not.toContain('Failed to fetch');
  });
});

describe('apiStatusAfterError', () => {
  it('429 to przekroczony limit zapytań', () => {
    expect(apiStatusAfterError(new ApiError(429, 'RATE_LIMITED'))).toBe('rate-limited');
  });

  it.each([500, 502, 503])('%i to błąd serwera', (status) => {
    expect(apiStatusAfterError(new ApiError(status))).toBe('error');
  });

  it.each([
    [400, 'INVALID_REQUEST'],
    [413, 'TEXT_TOO_LONG'],
    [422, 'AI_REFUSED'],
  ] as const)('%i znaczy, że serwer działa', (status, code) => {
    expect(apiStatusAfterError(new ApiError(status, code))).toBe('ok');
  });

  it('brak połączenia to błąd serwera', () => {
    expect(apiStatusAfterError(new TypeError('Failed to fetch'))).toBe('error');
  });

  it('zła treść odpowiedzi znaczy, że serwer działa', () => {
    expect(apiStatusAfterError(new InvalidResponseError())).toBe('ok');
  });
});
