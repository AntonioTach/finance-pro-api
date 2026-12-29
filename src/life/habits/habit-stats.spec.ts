// 1:1 port of the Rust tests in Tach's Life `habits/stats.rs`.
import {
  bestStreak,
  consistencyPercentage,
  currentStreak,
  graceDayTarget,
  GraceDayError,
  HabitSummary,
  LogLike,
  pickDailyTip,
  TipLike,
} from './habit-stats';
import { addDays, daysBetween } from '../../core/common/utils/date.util';

const log = (date: string, completed: boolean, grace = false): LogLike => ({
  date,
  completed,
  isGraceDay: grace,
});
const done = (dates: string[]): LogLike[] => dates.map((d) => log(d, true));
const tip = (id: number, law: string | null, category: string | null): TipLike => ({
  id: String(id),
  law,
  category,
});

describe('habit-stats', () => {
  describe('consistencyPercentage', () => {
    it('uses the habit age when younger than the window', () => {
      // 3 of 4 days
      expect(consistencyPercentage(done(['2026-01-01', '2026-01-02', '2026-01-03']), '2026-01-01', '2026-01-04')).toBe(75);
    });

    it('caps to a 30-day window', () => {
      // only 30/01 counts → 1/30 = 3%
      expect(consistencyPercentage(done(['2025-01-01', '2026-01-30']), '2025-01-01', '2026-01-30')).toBe(3);
    });

    it('is zero before the start', () => {
      expect(consistencyPercentage([], '2026-02-01', '2026-01-01')).toBe(0);
    });

    it('ignores not-completed logs', () => {
      expect(consistencyPercentage([log('2026-01-01', false)], '2026-01-01', '2026-01-01')).toBe(0);
    });
  });

  describe('currentStreak', () => {
    it('counts from today', () => {
      expect(currentStreak(done(['2026-01-08', '2026-01-09', '2026-01-10']), '2026-01-10')).toBe(3);
    });

    it('starts yesterday if today is pending', () => {
      expect(currentStreak(done(['2026-01-08', '2026-01-09']), '2026-01-10')).toBe(2);
    });

    it('is zero when yesterday was missed', () => {
      expect(currentStreak(done(['2026-01-07', '2026-01-08']), '2026-01-10')).toBe(0);
    });
  });

  it('bestStreak finds the longest run', () => {
    expect(bestStreak(done(['2026-01-01', '2026-01-02', '2026-01-05', '2026-01-06', '2026-01-07']))).toBe(3);
    expect(bestStreak([])).toBe(0);
  });

  describe('graceDayTarget', () => {
    const START = '2026-01-01';

    it('marks yesterday', () => {
      expect(graceDayTarget([], START, '2026-01-10')).toEqual({ ok: true, date: '2026-01-09' });
    });

    it('is not eligible when yesterday is done', () => {
      expect(graceDayTarget(done(['2026-01-09']), START, '2026-01-10')).toEqual({
        ok: false,
        error: GraceDayError.NOT_ELIGIBLE,
      });
    });

    it('is not eligible before the habit started', () => {
      // habit created today: yesterday didn't exist yet
      expect(graceDayTarget([], '2026-01-10', '2026-01-10')).toEqual({
        ok: false,
        error: GraceDayError.NOT_ELIGIBLE,
      });
    });

    it('can be used once per month', () => {
      const logs = [log('2026-01-04', true, true)];
      expect(graceDayTarget(logs, START, '2026-01-20')).toEqual({ ok: false, error: GraceDayError.ALREADY_USED });
      // next month it's available again
      expect(graceDayTarget(logs, START, '2026-02-03')).toEqual({ ok: true, date: '2026-02-02' });
    });
  });

  describe('pickDailyTip', () => {
    it('is random when no habit has enough history', () => {
      const tips = [tip(1, 'obvious', null), tip(2, 'satisfying', null)];
      const habits: HabitSummary[] = [{ category: 'lectura', startDate: '2026-01-08', consistency: 0 }];
      expect(pickDailyTip(habits, tips, '2026-01-10', () => 1)?.id).toBe('2');
    });

    it("matches the weakest habit's category", () => {
      const tips = [tip(1, 'easy', null), tip(2, 'obvious', 'lectura'), tip(3, null, 'ejercicio')];
      const habits: HabitSummary[] = [
        { category: 'ejercicio', startDate: '2026-01-01', consistency: 90 },
        { category: 'lectura', startDate: '2026-01-01', consistency: 20 },
      ];
      expect(pickDailyTip(habits, tips, '2026-01-10', () => 0)?.id).toBe('2');
    });

    it('falls back to the easy law', () => {
      const tips = [tip(1, 'obvious', null), tip(2, 'easy', null)];
      const habits: HabitSummary[] = [{ category: null, startDate: '2026-01-01', consistency: 10 }];
      expect(pickDailyTip(habits, tips, '2026-01-10', () => 0)?.id).toBe('2');
    });

    it('is null when there are no tips', () => {
      expect(pickDailyTip([], [], '2026-01-10', () => 0)).toBeNull();
    });
  });

  // Not in the Rust suite: the string-date helpers the port relies on.
  it('date helpers cross month/year/leap boundaries', () => {
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
    expect(daysBetween('2026-02-01', '2026-01-01')).toBe(-31);
  });
});
