/**
 * Date helpers shared by balance / corte calculations.
 *
 * Transactions store `date` as a timestamp at local 12:00 (see
 * TransactionsService.create), while cortes and transfers use DATEONLY
 * strings. These helpers translate a YYYY-MM-DD string into the local-time
 * boundaries used when comparing against transaction timestamps.
 */

/** Today's date as YYYY-MM-DD in the server's local timezone. */
export function todayStr(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** First instant of the given YYYY-MM-DD day, local time. */
export function startOfDay(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000`);
}

/** Last instant of the given YYYY-MM-DD day, local time. */
export function endOfDay(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999`);
}

// ── Calendar-day arithmetic on YYYY-MM-DD strings (timezone-free) ──────────

const toUtcMs = (dateStr: string): number => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** `dateStr` shifted by `days` calendar days, as YYYY-MM-DD. */
export function addDays(dateStr: string, days: number): string {
  return new Date(toUtcMs(dateStr) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole calendar days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / 86_400_000);
}
