import type { CallModel } from './services/analysisService';

/** Minimalny kształt wiązania Cloudflare do limitu żądań. */
export type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

export type Env = {
  ALLOWED_ORIGIN: string;
  ANTHROPIC_API_KEY: string;
  RATE_LIMITER: RateLimiter;
};

export type AppEnv = { Bindings: Env };

/** Zależności, które testy podmieniają, żeby nie wywoływać prawdziwego Claude. */
export type Deps = {
  createCallModel: (apiKey: string) => CallModel;
};
