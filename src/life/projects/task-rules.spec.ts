import { Area } from './models/project.model';
import { TaskStatus } from './models/project-task.model';
import {
  appendPosition,
  completedAtFor,
  computeMove,
  effectiveArea,
  inToday,
  isBlocked,
  isHttpUrl,
  isOpen,
} from './task-rules';

const { IDEA, PENDING, IN_PROGRESS, IN_REVIEW, DONE } = TaskStatus;

describe('task-rules', () => {
  describe('completedAtFor', () => {
    const now = new Date('2026-12-29T10:00:00Z');
    const before = new Date('2026-12-01T10:00:00Z');

    it('stamps the time when entering done', () => {
      expect(completedAtFor(IN_REVIEW, DONE, null, now)).toBe(now);
    });
    it('stamps it on creation directly in done', () => {
      expect(completedAtFor(null, DONE, null, now)).toBe(now);
    });
    it('keeps the original time when it stays in done', () => {
      expect(completedAtFor(DONE, DONE, before, now)).toBe(before);
    });
    it('clears it when leaving done', () => {
      expect(completedAtFor(DONE, PENDING, before, now)).toBeNull();
    });
    it('stays empty between non-done statuses', () => {
      expect(completedAtFor(PENDING, IN_PROGRESS, null, now)).toBeNull();
    });
  });

  describe('effectiveArea', () => {
    it('inherits the project area over the requested one', () => {
      expect(effectiveArea(Area.PERSONAL, { area: Area.WORK })).toBe(Area.WORK);
    });
    it('uses the requested area without a project', () => {
      expect(effectiveArea(Area.SCHOOL, null)).toBe(Area.SCHOOL);
    });
  });

  describe('isBlocked / isOpen', () => {
    it('is blocked only when the reason has text', () => {
      expect(isBlocked({ blockedReason: 'Esperando a Juan' })).toBe(true);
      expect(isBlocked({ blockedReason: '   ' })).toBe(false);
      expect(isBlocked({ blockedReason: null })).toBe(false);
      expect(isBlocked({})).toBe(false);
    });
    it('open = pending, in progress, in review', () => {
      expect([IDEA, PENDING, IN_PROGRESS, IN_REVIEW, DONE].map(isOpen)).toEqual([false, true, true, true, false]);
    });
  });

  describe('inToday', () => {
    const today = '2026-12-29';
    it('includes planned or due today or earlier', () => {
      expect(inToday({ status: PENDING, plannedDate: today }, today)).toBe(true);
      expect(inToday({ status: IN_PROGRESS, dueDate: '2026-12-01' }, today)).toBe(true);
      expect(inToday({ status: IN_REVIEW, plannedDate: '2027-01-05', dueDate: today }, today)).toBe(true);
    });
    it('excludes future dates and tasks without dates', () => {
      expect(inToday({ status: PENDING, plannedDate: '2026-12-30' }, today)).toBe(false);
      expect(inToday({ status: PENDING }, today)).toBe(false);
    });
    it('excludes ideas and done', () => {
      expect(inToday({ status: IDEA, plannedDate: today }, today)).toBe(false);
      expect(inToday({ status: DONE, dueDate: today }, today)).toBe(false);
    });
  });

  describe('appendPosition', () => {
    it('is 0 in an empty column', () => {
      expect(appendPosition([])).toBe(0);
    });
    it('goes after the last one even with gaps', () => {
      expect(appendPosition([{ position: 0 }, { position: 7 }, { position: 3 }])).toBe(8);
    });
  });

  describe('computeMove', () => {
    const col = (status: TaskStatus, ids: string[]) => ({ status, ids });
    const order = (updates: { id: string; status: TaskStatus; position: number }[], status: TaskStatus) =>
      updates
        .filter((u) => u.status === status)
        .sort((a, b) => a.position - b.position)
        .map((u) => u.id);

    it('reorders inside a column (down)', () => {
      const c = col(PENDING, ['a', 'b', 'c', 'd']);
      const res = computeMove(c, c, 'a', 2);
      expect(order(res, PENDING)).toEqual(['b', 'c', 'a', 'd']);
      expect(res.map((r) => r.position).sort()).toEqual([0, 1, 2, 3]);
    });

    it('reorders inside a column (up)', () => {
      const c = col(PENDING, ['a', 'b', 'c', 'd']);
      expect(order(computeMove(c, c, 'd', 0), PENDING)).toEqual(['d', 'a', 'b', 'c']);
    });

    it('moves between columns, changing status and renumbering both', () => {
      const res = computeMove(col(PENDING, ['a', 'b', 'c']), col(IN_PROGRESS, ['x', 'y']), 'b', 1);
      expect(order(res, PENDING)).toEqual(['a', 'c']);
      expect(order(res, IN_PROGRESS)).toEqual(['x', 'b', 'y']);
      expect(res.find((r) => r.id === 'b')).toEqual({ id: 'b', status: IN_PROGRESS, position: 1 });
      expect(res.find((r) => r.id === 'c')?.position).toBe(1);
    });

    it('drops into an empty column', () => {
      const res = computeMove(col(PENDING, ['a']), col(DONE, []), 'a', 0);
      expect(res).toEqual([{ id: 'a', status: DONE, position: 0 }]);
    });

    it('clamps an out-of-range index to the end / start', () => {
      expect(order(computeMove(col(PENDING, ['a']), col(IN_REVIEW, ['x', 'y']), 'a', 99), IN_REVIEW)).toEqual([
        'x',
        'y',
        'a',
      ]);
      const c = col(PENDING, ['a', 'b']);
      expect(order(computeMove(c, c, 'b', -5), PENDING)).toEqual(['b', 'a']);
    });

    it('keeping the same index is a no-op order', () => {
      const c = col(PENDING, ['a', 'b', 'c']);
      expect(order(computeMove(c, c, 'b', 1), PENDING)).toEqual(['a', 'b', 'c']);
    });

    it('fails when the task is not in the source column', () => {
      expect(() => computeMove(col(PENDING, ['a']), col(DONE, []), 'z', 0)).toThrow();
    });
  });

  describe('isHttpUrl', () => {
    it('accepts http and https', () => {
      expect(isHttpUrl('https://example.com/a?b=1')).toBe(true);
      expect(isHttpUrl('http://localhost:4200')).toBe(true);
    });
    it('rejects other protocols and garbage', () => {
      expect(isHttpUrl('ftp://example.com')).toBe(false);
      expect(isHttpUrl('javascript:alert(1)')).toBe(false);
      expect(isHttpUrl('example.com')).toBe(false);
      expect(isHttpUrl('')).toBe(false);
    });
  });
});
