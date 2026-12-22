import { isRealDate, type FieldError, type ModelOutput } from '@pdf-insight/shared';
import { toCents } from './amounts';

type Amount = ModelOutput['amounts'][number];
type DateEntry = ModelOutput['dates'][number];

export type CleanValues = {
  language: string | null;
  date: string | null;
  amounts: Amount[];
  dates: DateEntry[];
  errors: FieldError[];
};

const CURRENCY_CODES = new Set(Intl.supportedValuesOf('currency'));

/**
 * Sprawdza wartości, których nie pilnuje schemat. Zły skalar dostaje null, a zła pozycja listy
 * jest usuwana. Każdy taki przypadek trafia do "errors".
 */
export function cleanValues(output: ModelOutput): CleanValues {
  const errors: FieldError[] = [];
  const invalid = (field: string) => errors.push({ code: 'INVALID_VALUE', field });

  const language = output.document.language.trim().toLowerCase();
  const validLanguage = /^[a-z]{2}$/.test(language);
  if (!validLanguage) invalid('document.language');

  const date = output.document.date;
  const validDate = date === null || isRealDate(date);
  if (!validDate) invalid('document.date');

  const amounts = output.amounts.flatMap((amount, index) => {
    const currency = amount.currency.trim().toUpperCase();
    if (!CURRENCY_CODES.has(currency)) {
      invalid(`amounts[${index}].currency`);
      return [];
    }
    // Wartość zaokrąglamy do groszy, żeby w wyniku nie było np. 68080.49999.
    return [{ ...amount, currency, value: toCents(amount.value) / 100 }];
  });

  const dates = output.dates.filter((entry, index) => {
    const valid = isRealDate(entry.date);
    if (!valid) invalid(`dates[${index}].date`);
    return valid;
  });

  return {
    language: validLanguage ? language : null,
    date: validDate ? date : null,
    amounts,
    dates,
    errors,
  };
}
