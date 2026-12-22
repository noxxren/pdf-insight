/** Kwota w polskim zapisie, np. "184 500,00 zł". Nieznana waluta zostaje opisana kodem. */
export function formatAmount(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pl-PL', { style: 'currency', currency }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

/** Data ISO (RRRR-MM-DD) w polskim zapisie, np. "12 marca 2026". Zły zapis zostaje bez zmian. */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;

  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
