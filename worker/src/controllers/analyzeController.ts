import { analyzeRequestSchema } from '@pdf-insight/shared';
import type { Context } from 'hono';
import { AnalysisError } from '../errors';
import { errorResponse } from '../http';
import { analyzeDocument } from '../services/analysisService';
import type { AppEnv, Deps } from '../types';

export function createAnalyzeController(deps: Deps) {
  return async (c: Context<AppEnv>) => {
    // Rozmiar ciała sprawdził już bodyLimit w trasie.
    let body: unknown;
    try {
      body = JSON.parse(await c.req.text());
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
