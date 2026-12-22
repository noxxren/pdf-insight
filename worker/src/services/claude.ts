import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { modelOutputSchema } from '@pdf-insight/shared';
import { AnalysisError } from '../errors';
import type { CallModel } from './analysisService';
import { SYSTEM_PROMPT } from './prompt';

const MODEL = 'claude-haiku-5-5';
// Myślenie modelu też zużywa ten limit, więc zostawiamy zapas na sam JSON.
const MAX_TOKENS = 6000;
const TIMEOUT_MS = 25_000;

// Schemat dla modelu powstaje raz. SDK usuwa z niego ograniczenia, których API nie obsługuje.
const { schema } = zodOutputFormat(modelOutputSchema);

/** Błędy 4xx (poza 408, 409 i 429) wynikają z naszej konfiguracji, a reszta z chwilowej awarii. */
export function toAnalysisError(error: unknown): AnalysisError {
  const status =
    typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined;
  const ourFault =
    typeof status === 'number' &&
    status >= 400 &&
    status < 500 &&
    ![408, 409, 429].includes(status);
  return new AnalysisError(ourFault ? 'INTERNAL' : 'AI_UNAVAILABLE');
}

export function createCallModel(apiKey: string): CallModel {
  // Bez automatycznych ponowień SDK: ponawiamy sami i tylko po złej odpowiedzi.
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: TIMEOUT_MS });

  return async (message) => {
    try {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: message }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      });

      const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : []));
      return { stopReason: response.stop_reason, text: text.join('') };
    } catch (error) {
      throw toAnalysisError(error);
    }
  };
}
