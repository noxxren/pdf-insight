import {
  MAX_TEXT_LENGTH,
  analysisResultSchema,
  modelOutputSchema,
  type AnalysisResult,
  type AnalyzeRequest,
  type ModelOutput,
} from '@pdf-insight/shared';
import { AnalysisError } from '../errors';
import { buildDocumentMessage } from './prompt';
import { sanitizePages, type Sanitized } from './sanitize';
import { cleanValues } from './values';
import {
  findWarnings,
  hiddenTextWarnings,
  instructionWarnings,
  invisibleCharacterWarnings,
} from './warnings';

/** Odpowiedź modelu w najprostszej postaci: powód zakończenia i tekst. */
export type ModelReply = { stopReason: string | null; text: string };

/** Wysyła wiadomość do modelu. Prawdziwa wersja jest w claude.ts, testy podstawiają własną. */
export type CallModel = (message: string) => Promise<ModelReply>;

// Jedna próba i jedno ponowienie, tak jak wymaga brief.
const MAX_ATTEMPTS = 2;

function readOutput(reply: ModelReply): ModelOutput | null {
  // Tekst czytamy tylko po poprawnym zakończeniu. Przy ucięciu JSON jest niepełny.
  if (reply.stopReason !== 'end_turn') return null;

  try {
    const parsed = modelOutputSchema.safeParse(JSON.parse(reply.text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function buildResult(
  request: AnalyzeRequest,
  sanitized: Sanitized,
  output: ModelOutput,
): AnalysisResult {
  const values = cleanValues(output);

  // Na końcu wynik przechodzi przez ten sam schemat, który sprawdza go w przeglądarce.
  return analysisResultSchema.parse({
    document: {
      fileName: request.fileName,
      pages: sanitized.pages.length,
      language: values.language,
      type: output.document.type,
      title: output.document.title,
      date: values.date,
    },
    summary: output.summary,
    keyPoints: output.keyPoints,
    entities: output.entities,
    amounts: values.amounts,
    dates: values.dates,
    keywords: output.keywords,
    warnings: [
      ...instructionWarnings(output.containsInstructionsForAI),
      ...invisibleCharacterWarnings(sanitized.suspiciousCount),
      ...hiddenTextWarnings(request.hiddenTextPages),
      ...findWarnings(sanitized.pages, values.amounts),
    ],
    errors: values.errors,
  });
}

export async function analyzeDocument(
  request: AnalyzeRequest,
  callModel: CallModel,
): Promise<AnalysisResult> {
  // Model i kod sprawdzający kwoty widzą tylko oczyszczony tekst.
  const sanitized = sanitizePages(request.pages);
  // Limit liczymy po czyszczeniu, bo normalizacja potrafi z jednego znaku zrobić kilkanaście.
  const length = sanitized.pages.reduce((sum, page) => sum + page.length, 0);
  if (length > MAX_TEXT_LENGTH) throw new AnalysisError('TEXT_TOO_LONG');

  const message = buildDocumentMessage(sanitized.pages);

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const reply = await callModel(message);

    // Odmowy nie ponawiamy: kolejna próba dałaby tę samą odpowiedź.
    if (reply.stopReason === 'refusal') throw new AnalysisError('AI_REFUSED');

    const output = readOutput(reply);
    if (output) return buildResult(request, sanitized, output);
  }

  throw new AnalysisError('AI_BAD_OUTPUT');
}
