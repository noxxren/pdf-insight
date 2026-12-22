import { analysisResultSchema, errorResponseSchema } from '@pdf-insight/shared';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './index';
import { MAX_BODY_SIZE } from './routes/analyze';
import type { ModelReply } from './services/analysisService';
import { allowedOrigin, createEnv, modelOutput, pages, reply } from './testing/fixtures';
import type { Env } from './types';

type Options = { replies?: ModelReply[]; env?: Partial<Env> };

/** Składa aplikację z podstawionym modelem, żeby test nie wywoływał prawdziwego Claude. */
function setup({ replies = [reply(modelOutput)], env }: Options = {}) {
  const callModel = vi.fn();
  for (const next of replies) callModel.mockResolvedValueOnce(next);
  const createCallModel = vi.fn(() => callModel);
  const app = createApp({ createCallModel });
  const environment = createEnv(env);

  const post = (body: unknown, headers: Record<string, string> = {}) =>
    app.request(
      '/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: allowedOrigin, ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      },
      environment,
    );

  return { post, callModel, createCallModel, app, environment };
}

const validBody = { fileName: 'umowa.pdf', pages };

/** Żądanie wysyłane strumieniem kawałków po 10 000 bajtów, więc bez nagłówka Content-Length. */
function chunkedPost(totalBytes: number): RequestInit {
  const chunk = new Uint8Array(10_000).fill(97);
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const size = Math.min(chunk.length, totalBytes - sent);
      if (size === 0) return controller.close();
      controller.enqueue(chunk.subarray(0, size));
      sent += size;
    },
  });
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: allowedOrigin },
    body,
    // Node wymaga tej opcji przy ciele będącym strumieniem.
    duplex: 'half',
  } as RequestInit;
}

async function errorCode(response: Response) {
  return errorResponseSchema.parse(await response.json()).error.code;
}

describe('POST /analyze', () => {
  it('zwraca wynik zgodny ze schematem', async () => {
    const { post } = setup();

    const response = await post(validBody);

    expect(response.status).toBe(200);
    const result = analysisResultSchema.parse(await response.json());
    expect(result.document.fileName).toBe('umowa.pdf');
  });

  it('przekazuje modelowi klucz z sekretu Workera', async () => {
    const { post, createCallModel } = setup({ env: { ANTHROPIC_API_KEY: 'sekretny-klucz' } });

    await post(validBody);

    expect(createCallModel).toHaveBeenCalledWith('sekretny-klucz');
  });

  it('nie zwraca klucza w odpowiedzi', async () => {
    const { post } = setup({ env: { ANTHROPIC_API_KEY: 'sekretny-klucz' } });

    expect(await (await post(validBody)).text()).not.toContain('sekretny-klucz');
  });

  describe('zły kształt żądania', () => {
    it.each([
      ['to nie jest JSON', 'nie json'],
      ['brak stron', { fileName: 'a.pdf', pages: [] }],
      ['brak nazwy pliku', { pages }],
      ['strony nie są tekstem', { fileName: 'a.pdf', pages: [1, 2] }],
      ['pusta wartość', 'null'],
    ])('zwraca 400 INVALID_REQUEST: %s', async (_name, body) => {
      const { post, callModel } = setup();

      const response = await post(body);

      expect(response.status).toBe(400);
      expect(await errorCode(response)).toBe('INVALID_REQUEST');
      expect(callModel).not.toHaveBeenCalled();
    });
  });

  it('ignoruje pole hiddenTextPages ze starej wersji klienta', async () => {
    const { post } = setup();

    const response = await post({ ...validBody, hiddenTextPages: [1] });

    expect(response.status).toBe(200);
  });

  describe('limity rozmiaru', () => {
    it('przyjmuje tekst równy limitowi 23 000 znaków', async () => {
      const { post } = setup();

      const response = await post({ fileName: 'a.pdf', pages: ['a'.repeat(23_000)] });

      expect(response.status).toBe(200);
    });

    it('odrzuca tekst o jeden znak dłuższy niż limit', async () => {
      const { post, callModel } = setup();

      const response = await post({ fileName: 'a.pdf', pages: ['a'.repeat(23_001)] });

      expect(response.status).toBe(413);
      expect(await errorCode(response)).toBe('TEXT_TOO_LONG');
      expect(callModel).not.toHaveBeenCalled();
    });

    it('liczy znaki ze wszystkich stron razem', async () => {
      const { post } = setup();

      const response = await post({
        fileName: 'a.pdf',
        pages: ['a'.repeat(12_000), 'b'.repeat(12_000)],
      });

      expect(await errorCode(response)).toBe('TEXT_TOO_LONG');
    });

    it('odrzuca ciało większe niż dopuszczalne bez czytania go', async () => {
      const { post, callModel } = setup();

      const response = await post(validBody, { 'Content-Length': '5000000' });

      expect(response.status).toBe(413);
      expect(callModel).not.toHaveBeenCalled();
    });

    it('odrzuca zbyt duże ciało także bez nagłówka Content-Length', async () => {
      const { app, callModel, environment } = setup();

      const response = await app.request('/analyze', chunkedPost(MAX_BODY_SIZE + 1), environment);

      expect(response.status).toBe(413);
      expect(await errorCode(response)).toBe('TEXT_TOO_LONG');
      expect(callModel).not.toHaveBeenCalled();
    });

    it('nie odrzuca ciała równego limitowi, nawet bez nagłówka Content-Length', async () => {
      const { app, environment } = setup();

      const response = await app.request('/analyze', chunkedPost(MAX_BODY_SIZE), environment);

      // Treść nie jest poprawnym JSON, ale rozmiar mieści się w limicie.
      expect(response.status).toBe(400);
    });
  });

  describe('limit żądań', () => {
    it('zwraca 429 RATE_LIMITED, gdy limit jest wyczerpany', async () => {
      const RATE_LIMITER = { limit: vi.fn(() => Promise.resolve({ success: false })) };
      const { post, callModel } = setup({ env: { RATE_LIMITER } });

      const response = await post(validBody);

      expect(response.status).toBe(429);
      expect(await errorCode(response)).toBe('RATE_LIMITED');
      expect(callModel).not.toHaveBeenCalled();
    });

    it('liczy limit osobno dla każdego adresu IP', async () => {
      const RATE_LIMITER = { limit: vi.fn(() => Promise.resolve({ success: true })) };
      const { post } = setup({
        env: { RATE_LIMITER },
        replies: [reply(modelOutput), reply(modelOutput)],
      });

      await post(validBody, { 'CF-Connecting-IP': '203.0.113.7' });
      await post(validBody);

      expect(RATE_LIMITER.limit).toHaveBeenNthCalledWith(1, { key: '203.0.113.7' });
      expect(RATE_LIMITER.limit).toHaveBeenNthCalledWith(2, { key: 'unknown' });
    });
  });

  describe('błędy analizy', () => {
    it.each([
      ['odmowa modelu', [reply(modelOutput, 'refusal')], 422, 'AI_REFUSED'],
      ['dwie złe odpowiedzi', [reply({}), reply({})], 502, 'AI_BAD_OUTPUT'],
    ])('%s', async (_name, replies, status, code) => {
      const { post } = setup({ replies });

      const response = await post(validBody);

      expect(response.status).toBe(status);
      expect(await errorCode(response)).toBe(code);
    });

    it('ponawia po złej odpowiedzi i zwraca wynik', async () => {
      const { post, callModel } = setup({ replies: [reply({}), reply(modelOutput)] });

      expect((await post(validBody)).status).toBe(200);
      expect(callModel).toHaveBeenCalledTimes(2);
    });

    it('zwraca 500 INTERNAL, gdy kod rzuci nieznany błąd, i nie ujawnia jego treści', async () => {
      const callModel = vi.fn().mockRejectedValue(new Error('tajny szczegół'));
      const app = createApp({ createCallModel: () => callModel });

      const response = await app.request(
        '/analyze',
        { method: 'POST', body: JSON.stringify(validBody) },
        createEnv(),
      );

      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain('tajny szczegół');
    });
  });

  describe('CORS', () => {
    it('odpowiada na zapytanie wstępne przeglądarki dla strony z demo', async () => {
      const app = createApp();

      const response = await app.request(
        '/analyze',
        {
          method: 'OPTIONS',
          headers: {
            Origin: allowedOrigin,
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type',
          },
        },
        createEnv(),
      );

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(allowedOrigin);
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
    });

    it('dodaje zgodę CORS także do odpowiedzi z błędem, żeby strona mogła ją odczytać', async () => {
      const { post } = setup();

      const response = await post('nie json');

      expect(response.status).toBe(400);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(allowedOrigin);
    });

    it('nie daje zgody obcej stronie', async () => {
      const { post } = setup();

      const response = await post(validBody, { Origin: 'https://obca-strona.example' });

      expect(response.headers.get('Access-Control-Allow-Origin')).not.toBe(
        'https://obca-strona.example',
      );
    });
  });
});
