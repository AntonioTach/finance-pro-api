/**
 * Habit business rules as PURE functions (no database) — ported 1:1 from
 * Tach's Life `stats.rs`. This is the "smart" part of the module and the part
 * with tests. Every date is a LOCAL calendar day as `YYYY-MM-DD`; "today" is
 * always sent by the client.
 */
import { addDays, daysBetween } from '../../core/common/utils/date.util';
import { HabitLaw } from './models/habit-tip.model';

const CONSISTENCY_WINDOW_DAYS = 30;
const MIN_HISTORY_DAYS_FOR_TIP = 7;

export interface LogLike {
  date: string;
  completed: boolean;
  isGraceDay: boolean;
}

export interface TipLike {
  id: string;
  law: string | null;
  category: string | null;
}

/** Minimal data of a habit used to pick the tip of the day. */
export interface HabitSummary {
  category: string | null;
  startDate: string;
  consistency: number;
}

export enum GraceDayError {
  /** Yesterday is already done (or the habit didn't exist yet): nothing to save. */
  NOT_ELIGIBLE = 'NOT_ELIGIBLE',
  /** The grace day of this month was already used. */
  ALREADY_USED = 'ALREADY_USED',
}

const completedDates = (logs: LogLike[]): Set<string> =>
  new Set(logs.filter((l) => l.completed).map((l) => l.date));

/**
 * % of days done since the habit exists, capped to the last 30 days: a bad
 * week a year ago shouldn't weigh forever.
 */
export function consistencyPercentage(logs: LogLike[], startDate: string, today: string): number {
  const ageDays = daysBetween(startDate, today) + 1;
  if (ageDays <= 0) return 0;
  const windowDays = Math.min(ageDays, CONSISTENCY_WINDOW_DAYS);
  const windowStart = addDays(today, -(windowDays - 1));

  const completed = [...completedDates(logs)].filter((d) => d >= windowStart && d <= today).length;
  return Math.round((completed / windowDays) * 100);
}

/**
 * Counts backwards from today. If today isn't marked yet it starts from
 * yesterday: the streak doesn't "break" before the user had their chance.
 */
export function currentStreak(logs: LogLike[], today: string): number {
  const done = completedDates(logs);
  let cursor = done.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (done.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest streak ever. Always computed from logs (never stored). */
export function bestStreak(logs: LogLike[]): number {
  const dates = [...completedDates(logs)].sort();
  let best = 0;
  let current = 0;
  let previous: string | null = null;
  for (const date of dates) {
    current = previous !== null && addDays(previous, 1) === date ? current + 1 : 1;
    best = Math.max(best, current);
    previous = date;
  }
  return best;
}

/**
 * Grace day: marks YESTERDAY as done, at most once per calendar month.
 * Returns the date to mark (yesterday) or the reason it can't be used.
 */
export function graceDayTarget(
  logs: LogLike[],
  startDate: string,
  today: string,
): { ok: true; date: string } | { ok: false; error: GraceDayError } {
  const yesterday = addDays(today, -1);

  // If the habit started today, yesterday didn't exist: nothing to save.
  if (yesterday < startDate || logs.some((l) => l.date === yesterday && l.completed)) {
    return { ok: false, error: GraceDayError.NOT_ELIGIBLE };
  }
  const month = today.slice(0, 7);
  if (logs.some((l) => l.isGraceDay && l.date.slice(0, 7) === month)) {
    return { ok: false, error: GraceDayError.ALREADY_USED };
  }
  return { ok: true, date: yesterday };
}

/**
 * Tip of the day. Priority:
 * 1. a tip of the category of the weakest habit (with ≥7 days of history)
 * 2. tips of the "easy" law (friction is usually why consistency is low)
 * 3. any tip
 *
 * `random(n)` picks an index in [0, n); injected so it can be tested.
 */
export function pickDailyTip<T extends TipLike>(
  habits: HabitSummary[],
  tips: T[],
  today: string,
  random: (n: number) => number,
): T | null {
  const pick = (pool: T[]): T | null => (pool.length ? pool[random(pool.length)] : null);

  const eligible = habits.filter((h) => daysBetween(h.startDate, today) + 1 >= MIN_HISTORY_DAYS_FOR_TIP);
  if (eligible.length === 0) return pick(tips);
  // First habit with the lowest consistency (same tie-break as Rust's min_by_key).
  const weakest = eligible.reduce((min, h) => (h.consistency < min.consistency ? h : min));

  const byCategory = tips.filter((t) => t.category !== null && t.category === weakest.category);
  if (byCategory.length) return pick(byCategory);

  const easy = tips.filter((t) => t.law === HabitLaw.EASY);
  if (easy.length) return pick(easy);

  return pick(tips);
}
