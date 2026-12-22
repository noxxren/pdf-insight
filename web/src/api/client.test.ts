import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, InvalidResponseError, analyzeDocument, checkHealth } from './client';

function stubFetch(response: Partial<Response> | Error) {
  const fetchMock = vi.fn(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response as Response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('checkHealth', () => {
  it('pyta API o /health i przekazuje sygnał przerwania', async () => {
    const fetchMock = stubFetch({ ok: true });
    const controller = new AbortController();

    await checkHealth(controller.signal);

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:8787/health', {
      signal: controller.signal,
    });
  });

  it('kończy się bez wartości, gdy API działa', async () => {
    stubFetch({ ok: true });

    await expect(checkHealth(new AbortController().signal)).resolves.toBeUndefined();
  });

  it('rzuca błąd z kodem odpowiedzi, gdy API odpowie błędem', async () => {
    stubFetch({ ok: false, status: 503 });

    await expect(checkHealth(new AbortController().signal)).rejects.toThrow('503');
  });

  it('rzuca ApiError z kodem odpowiedzi, żeby dało się odróżnić limit zapytań', async () => {
    stubFetch({ ok: false, status: 429 });

    const error: unknown = await checkHealth(new AbortController().signal).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429 });
  });

  it('przekazuje dalej błąd sieci', async () => {
    stubFetch(new TypeError('Failed to fetch'));

    await expect(checkHealth(new AbortController().signal)).rejects.toThrow('Failed to fetch');
  });
});

describe('analyzeDocument', () => {
  const request = { fileName: 'umowa.pdf', pages: ['Tekst umowy'], hiddenTextPages: [] };
  const result = {
    document: {
      fileName: 'umowa.pdf',
      pages: 1,
      language: 'pl',
      type: 'umowa',
      title: null,
      date: null,
    },
    summary: 'Krótkie podsumowanie.',
    keyPoints: ['Pierwszy', 'Drugi', 'Trzeci'],
    entities: { organizations: [], people: [] },
    amounts: [],
    dates: [],
    keywords: [],
    warnings: [],
    errors: [],
  };

  function stubJson(status: number, body: unknown) {
    return stubFetch({
      ok: status >= 200 && status < 300,
      status,
      json: () =>
        body === undefined ? Promise.reject(new SyntaxError('brak JSON')) : Promise.resolve(body),
    });
  }

  it('wysyła dane pliku jako JSON metodą POST na adres /analyze', async () => {
    const fetchMock = stubJson(200, result);
    const controller = new AbortController();

    await analyzeDocument(request, controller.signal);

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:8787/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
  });

  it('zwraca wynik zgodny ze schematem', async () => {
    stubJson(200, result);

    const analysis = await analyzeDocument(request, new AbortController().signal);

    expect(analysis.summary).toBe('Krótkie podsumowanie.');
    expect(analysis.document.fileName).toBe('umowa.pdf');
  });

  it.each([
    ['429', 429, 'RATE_LIMITED'],
    ['502', 502, 'AI_BAD_OUTPUT'],
    ['413', 413, 'TEXT_TOO_LONG'],
  ])('rzuca ApiError z kodem błędu z odpowiedzi Workera: %s', async (_name, status, code) => {
    stubJson(status, { error: { code } });

    const error: unknown = await analyzeDocument(request, new AbortController().signal).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, code });
  });

  it.each([
    ['odpowiedź nie jest JSON-em', undefined],
    ['nieznany kod błędu', { error: { code: 'COŚ' } }],
    ['zły kształt błędu', { message: 'oops' }],
  ])('rzuca ApiError bez kodu, gdy: %s', async (_name, body) => {
    stubJson(500, body);

    const error: unknown = await analyzeDocument(request, new AbortController().signal).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 500, code: undefined });
  });

  it('rzuca InvalidResponseError, gdy wynik nie zgadza się ze schematem', async () => {
    stubJson(200, { ...result, keyPoints: ['Tylko jeden'] });

    await expect(analyzeDocument(request, new AbortController().signal)).rejects.toBeInstanceOf(
      InvalidResponseError,
    );
  });

  it('rzuca InvalidResponseError, gdy odpowiedź 200 nie jest JSON-em', async () => {
    stubJson(200, undefined);

    await expect(analyzeDocument(request, new AbortController().signal)).rejects.toBeInstanceOf(
      InvalidResponseError,
    );
  });

  it('przekazuje dalej błąd sieci', async () => {
    stubFetch(new TypeError('Failed to fetch'));

    await expect(analyzeDocument(request, new AbortController().signal)).rejects.toThrow(
      'Failed to fetch',
    );
  });
});
