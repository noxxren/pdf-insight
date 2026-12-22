import { describe, expect, it } from 'vitest';
import app from './index';

const env = { ALLOWED_ORIGIN: 'https://demo.example' };

function getHealth(origin: string) {
  return app.request('/health', { headers: { Origin: origin } }, env);
}

describe('GET /health', () => {
  it('odpowiada, że API działa', async () => {
    const response = await getHealth(env.ALLOWED_ORIGIN);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('daje zgodę CORS stronie z demo', async () => {
    const response = await getHealth(env.ALLOWED_ORIGIN);

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(env.ALLOWED_ORIGIN);
  });

  it('nie daje zgody CORS obcej stronie', async () => {
    const response = await getHealth('https://obca-strona.example');

    expect(response.headers.get('Access-Control-Allow-Origin')).not.toBe(
      'https://obca-strona.example',
    );
    expect(response.headers.get('Access-Control-Allow-Origin')).not.toBe('*');
  });
});
