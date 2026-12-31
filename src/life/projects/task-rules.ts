/**
 * Business rules of the projects module as pure functions (no DB), so they are
 * unit-tested in isolation. The service only loads rows, calls these and saves.
 */
import { Area } from './models/project.model';
import { TaskStatus } from './models/project-task.model';

/** Statuses shown as columns on a project's board (ideas live in their own tab). */
export const BOARD_STATUSES: readonly TaskStatus[] = [
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
  TaskStatus.DONE,
];

/** "Open" = still to do: counted on project cards and listed in "Pendientes". */
export const OPEN_STATUSES: readonly TaskStatus[] = [
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
];

export function isOpen(status: TaskStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

/** Entering `done` stamps the completion time; leaving it clears it; otherwise unchanged. */
export function completedAtFor(
  prevStatus: TaskStatus | null,
  nextStatus: TaskStatus,
  prevCompletedAt: Date | null,
  now: Date,
): Date | null {
  if (nextStatus !== TaskStatus.DONE) return null;
  if (prevStatus === TaskStatus.DONE && prevCompletedAt) return prevCompletedAt;
  return now;
}

/** A task with a project always takes the project's area. */
export function effectiveArea(requested: Area | undefined, project: { area: Area } | null): Area | undefined {
  return project ? project.area : requested;
}

/** Blocked is not a status: a task is blocked while `blockedReason` has text. */
export function isBlocked(task: { blockedReason?: string | null }): boolean {
  return !!task.blockedReason?.trim();
}

/** "Hoy": planned or due on/before the client's local `today`, excluding ideas and done. */
export function inToday(
  task: { status: TaskStatus; plannedDate?: string | null; dueDate?: string | null },
  today: string,
): boolean {
  if (task.status === TaskStatus.IDEA || task.status === TaskStatus.DONE) return false;
  return (!!task.plannedDate && task.plannedDate <= today) || (!!task.dueDate && task.dueDate <= today);
}

/** Position for a task that enters a column without being dragged: at the end. */
export function appendPosition(column: { position: number }[]): number {
  if (column.length === 0) return 0;
  return Math.max(...column.map((t) => t.position)) + 1;
}

export interface BoardColumn {
  status: TaskStatus;
  /** Task ids in their current order. */
  ids: string[];
}

export interface PositionUpdate {
  id: string;
  status: TaskStatus;
  position: number;
}

/**
 * Moves `taskId` from `source` to `target` at `toIndex` (clamped) and returns the new
 * status/position of every task in the affected column(s), renumbered 0..n-1.
 * `source` and `target` with the same status mean a reorder inside one column.
 */
export function computeMove(
  source: BoardColumn,
  target: BoardColumn,
  taskId: string,
  toIndex: number,
): PositionUpdate[] {
  if (!source.ids.includes(taskId)) {
    throw new Error('The task is not in the source column');
  }
  const numbered = (status: TaskStatus, ids: string[]): PositionUpdate[] =>
    ids.map((id, position) => ({ id, status, position }));
  const clamp = (i: number, max: number) => Math.min(Math.max(Math.trunc(i) || 0, 0), max);

  if (source.status === target.status) {
    const ids = source.ids.filter((id) => id !== taskId);
    ids.splice(clamp(toIndex, ids.length), 0, taskId);
    return numbered(source.status, ids);
  }

  const remaining = source.ids.filter((id) => id !== taskId);
  const dest = target.ids.filter((id) => id !== taskId);
  dest.splice(clamp(toIndex, dest.length), 0, taskId);
  return [...numbered(source.status, remaining), ...numbered(target.status, dest)];
}

/** Only absolute http(s) URLs are accepted as task links. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
