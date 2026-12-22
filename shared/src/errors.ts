import { z } from 'zod';

/** Kody błędów, które Worker zwraca zamiast komunikatów. Polskie teksty tworzy dopiero frontend. */
export const ERROR_CODES = [
  'INVALID_REQUEST',
  'TEXT_TOO_LONG',
  'RATE_LIMITED',
  'AI_REFUSED',
  'AI_BAD_OUTPUT',
  'AI_UNAVAILABLE',
  'INTERNAL',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const errorResponseSchema = z.object({
  error: z.object({ code: z.enum(ERROR_CODES) }),
});
