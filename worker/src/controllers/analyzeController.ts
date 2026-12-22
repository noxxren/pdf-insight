import { analyzeRequestSchema } from '@pdf-insight/shared';
import type { Context } from 'hono';
import { AnalysisError } from '../errors';
import { errorResponse } from '../http';
import { analyzeDocument } from '../services/analysisService';
import type { AppEnv, Deps } from '../types';

// Z zapasem na znaki specjalne w JSON. Większe ciało odrzucamy bez czytania.
const MAX_BODY_SIZE = 200_000;

export function createAnalyzeController(deps: Deps) {
  return async (c: Context<AppEnv>) => {
    if (Number(c.req.header('content-length') ?? 0) > MAX_BODY_SIZE) {
      return errorResponse(c, 'TEXT_TOO_LONG');
    }

    const raw = await c.req.text();
    if (raw.length > MAX_BODY_SIZE) return errorResponse(c, 'TEXT_TOO_LONG');

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return errorResponse(c, 'INVALID_REQUEST');
    }

    const request = analyzeRequestSchema.safeParse(body);
    if (!request.success) return errorResponse(c, 'INVALID_REQUEST');

    try {
      const callModel = deps.createCallModel(c.env.ANTHROPIC_API_KEY);
      return c.json(await analyzeDocument(request.data, callModel));
    } catch (error) {
      if (error instanceof AnalysisError) return errorResponse(c, error.code);
      throw error;
    }
  };
}
