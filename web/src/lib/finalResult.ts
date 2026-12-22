import {
  WARNING_CODES,
  analysisResultSchema,
  type AnalysisResult,
  type Warning,
} from '@pdf-insight/shared';
import type { HiddenTextCheck, PdfDocument } from './readPdf';

/** Ostrzeżenia, które zna przeglądarka: strony bez tekstu i tekst niewidoczny dla człowieka. */
export function browserWarnings(
  document: PdfDocument,
  hiddenText: HiddenTextCheck | null,
): Warning[] {
  const warnings: Warning[] = [];

  if (document.pagesWithoutText.length > 0) {
    warnings.push({ code: 'PAGES_WITHOUT_TEXT', detail: document.pagesWithoutText.join(', ') });
  }
  if (hiddenText && hiddenText.pages.length > 0) {
    warnings.push({ code: 'HIDDEN_TEXT', detail: hiddenText.pages.join(', ') });
  }
  if (hiddenText?.failed) warnings.push({ code: 'HIDDEN_TEXT_UNCHECKED', detail: null });

  return warnings;
}

/** Łączy ostrzeżenia Workera i przeglądarki. Powtórzony kod wchodzi raz, a kolejność jest stała. */
export function mergeWarnings(fromWorker: Warning[], fromBrowser: Warning[]): Warning[] {
  const merged = [...fromWorker];
  for (const warning of fromBrowser) {
    if (!merged.some((existing) => existing.code === warning.code)) merged.push(warning);
  }
  return merged.sort((a, b) => WARNING_CODES.indexOf(a.code) - WARNING_CODES.indexOf(b.code));
}

/** Wynik, który widzi i pobiera użytkownik: odpowiedź Workera plus ostrzeżenia przeglądarki, sprawdzone schematem. */
export function buildFinalResult(
  result: AnalysisResult,
  document: PdfDocument,
  hiddenText: HiddenTextCheck | null,
): AnalysisResult {
  const warnings = mergeWarnings(result.warnings, browserWarnings(document, hiddenText));
  return analysisResultSchema.parse({ ...result, warnings });
}
