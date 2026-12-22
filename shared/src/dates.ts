const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Prawda tylko dla dat, które istnieją w kalendarzu, np. 2026-02-30 nie przechodzi. */
export function isRealDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;

  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year ?? 0, (month ?? 0) - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === (month ?? 0) - 1 &&
    date.getUTCDate() === day
  );
}
