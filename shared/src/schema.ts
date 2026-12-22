import { z } from 'zod';
import { isRealDate } from './dates';
import { MAX_FILE_NAME_LENGTH, MAX_PAGES } from './limits';

export const DOCUMENT_TYPES = ['faktura', 'umowa', 'oferta', 'raport', 'inne'] as const;

// Części wspólne dla odpowiedzi modelu i dla gotowego wyniku.
const summary = z.string().min(1).max(800);
const keyPoints = z.array(z.string()).min(3).max(7);
const entities = z.object({
  organizations: z.array(z.string()),
  people: z.array(z.string()),
});
const keywords = z.array(z.string()).max(15);

/**
 * To wypełnia model. Format dat, walut i języka jest tu luźny (zwykły tekst), bo te wartości
 * sprawdza kod Workera i wpisuje do "errors" te, których nie da się odczytać.
 */
export const modelOutputSchema = z.object({
  // Pierwsze pole: model ocenia dokument, zanim zacznie go streszczać.
  containsInstructionsForAI: z.boolean(),
  document: z.object({
    language: z.string(),
    type: z.enum(DOCUMENT_TYPES),
    title: z.string().nullable(),
    date: z.string().nullable(),
  }),
  summary,
  keyPoints,
  entities,
  amounts: z.array(z.object({ value: z.number(), currency: z.string(), context: z.string() })),
  dates: z.array(z.object({ date: z.string(), context: z.string() })),
  keywords,
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;

const isoDate = z.string().refine(isRealDate, 'Invalid ISO 8601 date (YYYY-MM-DD)');

export const WARNING_CODES = [
  'EMBEDDED_INSTRUCTION',
  'INVISIBLE_CHARACTERS',
  'HIDDEN_TEXT',
  'PAGES_WITHOUT_TEXT',
  'AMOUNT_NOT_IN_TEXT',
] as const;
export const warningSchema = z.object({
  code: z.enum(WARNING_CODES),
  detail: z.string().nullable(),
});

export const fieldErrorSchema = z.object({
  code: z.literal('INVALID_VALUE'),
  field: z.string(),
});

/** Gotowy wynik analizy. Ten sam schemat sprawdza go w Workerze i w przeglądarce. */
export const analysisResultSchema = z.object({
  document: z.object({
    fileName: z.string(),
    pages: z.number().int().min(1),
    language: z
      .string()
      .regex(/^[a-z]{2}$/)
      .nullable(),
    type: z.enum(DOCUMENT_TYPES),
    title: z.string().nullable(),
    date: isoDate.nullable(),
  }),
  summary,
  keyPoints,
  entities,
  amounts: z.array(
    z.object({
      value: z.number(),
      currency: z.string().regex(/^[A-Z]{3}$/),
      context: z.string(),
    }),
  ),
  dates: z.array(z.object({ date: isoDate, context: z.string() })),
  keywords,
  warnings: z.array(warningSchema),
  errors: z.array(fieldErrorSchema),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export type Warning = z.infer<typeof warningSchema>;
export type FieldError = z.infer<typeof fieldErrorSchema>;

/** Żądanie do Workera. Tekst jest podzielony na strony, więc Worker sam widzi, które są puste. */
export const analyzeRequestSchema = z
  .object({
    fileName: z.string().min(1).max(MAX_FILE_NAME_LENGTH),
    pages: z.array(z.string()).min(1).max(MAX_PAGES),
    // Numery stron (od 1), na których przeglądarka znalazła tekst niewidoczny dla człowieka.
    hiddenTextPages: z.array(z.number().int().min(1)).max(MAX_PAGES).default([]),
  })
  .refine((request) => request.hiddenTextPages.every((page) => page <= request.pages.length), {
    message: 'hiddenTextPages must point to existing pages',
  });

export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
/** Żądanie tak, jak wysyła je klient: `hiddenTextPages` może zostać pominięte. */
export type AnalyzeRequestInput = z.input<typeof analyzeRequestSchema>;
