import { describe, expect, it } from 'vitest';
import {
  analysisResultSchema,
  analyzeRequestSchema,
  modelOutputSchema,
  type AnalysisResult,
  type ModelOutput,
} from './schema';

const modelOutput: ModelOutput = {
  containsInstructionsForAI: false,
  document: { language: 'pl', type: 'umowa', title: 'Umowa ramowa', date: '2026-03-12' },
  summary: 'Umowa o wdrożenie systemu CRM.',
  keyPoints: ['Wdrożenie CRM', 'Pięć etapów', 'Płatność po odbiorze'],
  entities: { organizations: ['Nordwave Logistics'], people: ['Julia Mazur'] },
  amounts: [{ value: 184500, currency: 'PLN', context: 'Wartość wdrożenia netto' }],
  dates: [{ date: '2026-03-12', context: 'Data zawarcia umowy' }],
  keywords: ['CRM'],
};

const result: AnalysisResult = {
  ...modelOutput,
  document: {
    fileName: 'umowa.pdf',
    pages: 12,
    language: 'pl',
    type: 'umowa',
    title: 'Umowa ramowa',
    date: '2026-03-12',
  },
  warnings: [{ code: 'PAGES_WITHOUT_TEXT', detail: '11' }],
  errors: [],
};

describe('modelOutputSchema', () => {
  it('przyjmuje poprawną odpowiedź', () => {
    expect(modelOutputSchema.safeParse(modelOutput).success).toBe(true);
  });

  it('przyjmuje pustą datę i puste listy', () => {
    const output = {
      ...modelOutput,
      document: { ...modelOutput.document, title: null, date: null },
      amounts: [],
      dates: [],
      keywords: [],
    };
    expect(modelOutputSchema.safeParse(output).success).toBe(true);
  });

  it.each([2, 8])('odrzuca %i kluczowych punktów', (count) => {
    const keyPoints = Array.from({ length: count }, (_, index) => `Punkt ${index}`);
    expect(modelOutputSchema.safeParse({ ...modelOutput, keyPoints }).success).toBe(false);
  });

  it('odrzuca nieznany typ dokumentu', () => {
    const document = { ...modelOutput.document, type: 'pozew' };
    expect(modelOutputSchema.safeParse({ ...modelOutput, document }).success).toBe(false);
  });

  it('wymaga oceny, czy dokument zawiera polecenia dla AI', () => {
    const incomplete: Partial<ModelOutput> = { ...modelOutput };
    delete incomplete.containsInstructionsForAI;
    expect(modelOutputSchema.safeParse(incomplete).success).toBe(false);
  });

  it('odrzuca zbyt długie podsumowanie', () => {
    expect(modelOutputSchema.safeParse({ ...modelOutput, summary: 'a'.repeat(801) }).success).toBe(
      false,
    );
    expect(modelOutputSchema.safeParse({ ...modelOutput, summary: 'a'.repeat(800) }).success).toBe(
      true,
    );
  });

  it('odrzuca puste podsumowanie', () => {
    expect(modelOutputSchema.safeParse({ ...modelOutput, summary: '' }).success).toBe(false);
  });

  it('odrzuca brakujące pole', () => {
    const incomplete: Partial<ModelOutput> = { ...modelOutput };
    delete incomplete.amounts;
    expect(modelOutputSchema.safeParse(incomplete).success).toBe(false);
  });
});

describe('analysisResultSchema', () => {
  it('przyjmuje gotowy wynik', () => {
    expect(analysisResultSchema.safeParse(result).success).toBe(true);
  });

  it('przyjmuje ostrzeżenie o poleceniu dla AI bez szczegółów', () => {
    const warnings = [{ code: 'EMBEDDED_INSTRUCTION', detail: null }];
    expect(analysisResultSchema.safeParse({ ...result, warnings }).success).toBe(true);
  });

  it('przyjmuje brak języka i daty', () => {
    const document = { ...result.document, language: null, date: null };
    expect(analysisResultSchema.safeParse({ ...result, document }).success).toBe(true);
  });

  it('odrzuca datę, której nie ma w kalendarzu', () => {
    const document = { ...result.document, date: '2026-02-30' };
    expect(analysisResultSchema.safeParse({ ...result, document }).success).toBe(false);
  });

  it('odrzuca walutę zapisaną małymi literami', () => {
    const amounts = [{ value: 1, currency: 'pln', context: 'x' }];
    expect(analysisResultSchema.safeParse({ ...result, amounts }).success).toBe(false);
  });

  it('odrzuca język dłuższy niż dwie litery', () => {
    const document = { ...result.document, language: 'pol' };
    expect(analysisResultSchema.safeParse({ ...result, document }).success).toBe(false);
  });

  it('odrzuca nieznany kod ostrzeżenia', () => {
    const warnings = [{ code: 'COŚ', detail: null }];
    expect(analysisResultSchema.safeParse({ ...result, warnings }).success).toBe(false);
  });

  it('wymaga list ostrzeżeń i błędów', () => {
    const incomplete: Partial<AnalysisResult> = { ...result };
    delete incomplete.warnings;
    expect(analysisResultSchema.safeParse(incomplete).success).toBe(false);
  });
});

describe('analyzeRequestSchema: strony z ukrytym tekstem', () => {
  const base = { fileName: 'a.pdf', pages: ['x', 'y'] };

  it('domyślnie nie ma takich stron', () => {
    expect(analyzeRequestSchema.parse(base).hiddenTextPages).toEqual([]);
  });

  it('przyjmuje numery istniejących stron', () => {
    expect(analyzeRequestSchema.safeParse({ ...base, hiddenTextPages: [1, 2] }).success).toBe(true);
  });

  it.each([[[3]], [[0]], [[1.5]], [['1']]])('odrzuca numery %j', (hiddenTextPages) => {
    expect(analyzeRequestSchema.safeParse({ ...base, hiddenTextPages }).success).toBe(false);
  });
});

describe('analyzeRequestSchema', () => {
  it('przyjmuje nazwę pliku i strony', () => {
    expect(
      analyzeRequestSchema.safeParse({ fileName: 'a.pdf', pages: ['tekst', ''] }).success,
    ).toBe(true);
  });

  it.each([
    ['brak stron', { fileName: 'a.pdf', pages: [] }],
    ['pusta nazwa pliku', { fileName: '', pages: ['x'] }],
    ['strony nie są tekstem', { fileName: 'a.pdf', pages: [1] }],
    ['brak nazwy pliku', { pages: ['x'] }],
  ])('odrzuca: %s', (_name, body) => {
    expect(analyzeRequestSchema.safeParse(body).success).toBe(false);
  });
});
