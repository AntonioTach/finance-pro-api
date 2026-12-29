import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Op } from 'sequelize';
import { Habit } from './models/habit.model';
import { HabitLog } from './models/habit-log.model';
import { HabitNote } from './models/habit-note.model';
import { HabitTip } from './models/habit-tip.model';
import { CreateHabitDto } from './dto/create-habit.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';
import { LogDayDto } from './dto/log-day.dto';
import {
  bestStreak,
  consistencyPercentage,
  currentStreak,
  graceDayTarget,
  GraceDayError,
  pickDailyTip,
} from './habit-stats';

export interface HabitOverview {
  habit: Habit;
  isCompletedToday: boolean;
  consistencyPercentage: number;
  currentStreak: number;
}

export interface HabitDetail {
  habit: Habit;
  logs: HabitLog[];
  consistencyPercentage: number;
  currentStreak: number;
  bestStreak: number;
  graceDayAvailable: boolean;
}

const REQUIRED_TEXT = ['name', 'purpose', 'minimumVersion'] as const;
const OPTIONAL_TEXT = [
  'goalDescription',
  'goalTargetDate',
  'anchorHabit',
  'reminderTime',
  'reminderContext',
  'ifObstacle',
  'thenSolution',
  'unit',
  'pairedReward',
] as const;

/**
 * Tach's Life habits. Every query is scoped to the authenticated user: a habit
 * of someone else is a 404. "Today" always comes from the client (its local day).
 */
@Injectable()
export class HabitsService {
  // ── List / detail ─────────────────────────────────────────────────────────

  async findAll(userId: string, today: string, archived = false): Promise<HabitOverview[]> {
    const habits = await Habit.findAll({
      where: { userId, isActive: !archived },
      order: [['createdAt', 'ASC']],
    });
    const logsByHabit = await this.logsByHabit(habits.map((h) => h.id));

    return habits.map((habit) => {
      const logs = logsByHabit.get(habit.id) ?? [];
      return {
        habit,
        isCompletedToday: logs.some((l) => l.date === today && l.completed),
        consistencyPercentage: consistencyPercentage(logs, habit.startDate, today),
        currentStreak: currentStreak(logs, today),
      };
    });
  }

  async findOne(id: string, userId: string, today: string): Promise<HabitDetail> {
    const habit = await this.ownedHabit(id, userId);
    const logs = await this.logsFor(id);
    return {
      habit,
      logs,
      consistencyPercentage: consistencyPercentage(logs, habit.startDate, today),
      currentStreak: currentStreak(logs, today),
      bestStreak: bestStreak(logs),
      graceDayAvailable: graceDayTarget(logs, habit.startDate, today).ok,
    };
  }

  // ── Create / update / archive / delete ───────────────────────────────────

  async create(userId: string, dto: CreateHabitDto): Promise<Habit> {
    const data = this.clean(dto, true);
    return Habit.create({ ...data, startDate: dto.startDate, userId });
  }

  async update(id: string, userId: string, dto: UpdateHabitDto): Promise<Habit> {
    const habit = await this.ownedHabit(id, userId);
    // startDate is fixed once the habit exists: logs and stats depend on it.
    const { startDate: _ignored, ...rest } = dto;
    await habit.update(this.clean(rest, false));
    return habit;
  }

  async setActive(id: string, userId: string, isActive: boolean): Promise<Habit> {
    const habit = await this.ownedHabit(id, userId);
    await habit.update({ isActive });
    return habit;
  }

  /** Deletes the habit and, by CASCADE, its logs and notes. */
  async remove(id: string, userId: string): Promise<void> {
    const habit = await this.ownedHabit(id, userId);
    await habit.destroy();
  }

  // ── Daily logs ────────────────────────────────────────────────────────────

  /** Creates or replaces the log of that day. */
  async logDay(id: string, userId: string, dto: LogDayDto): Promise<HabitLog> {
    const habit = await this.ownedHabit(id, userId);
    if (dto.date < habit.startDate) {
      throw new BadRequestException('The date is before the habit started');
    }
    // A quantity only makes sense when the habit has a unit (e.g. "páginas").
    const quantity = habit.unit ? (dto.quantity ?? null) : null;
    return this.upsertLog(id, dto.date, {
      completed: dto.completed,
      quantity,
      usedMinimum: dto.usedMinimum ?? false,
      isGraceDay: false,
    });
  }

  /** Marks YESTERDAY as done, once per calendar month. */
  async useGraceDay(id: string, userId: string, today: string): Promise<HabitLog> {
    const habit = await this.ownedHabit(id, userId);
    const result = graceDayTarget(await this.logsFor(id), habit.startDate, today);
    // `in` narrowing: the project compiles without strictNullChecks, where `ok` doesn't narrow.
    if ('error' in result) {
      if (result.error === GraceDayError.ALREADY_USED) {
        throw new ConflictException('You already used this month’s grace day');
      }
      throw new BadRequestException(
        'Grace day not available: yesterday is already done or the habit did not exist yet',
      );
    }
    return this.upsertLog(id, result.date, {
      completed: true,
      quantity: null,
      usedMinimum: false,
      isGraceDay: true,
    });
  }

  // ── Tips ──────────────────────────────────────────────────────────────────

  async dailyTip(userId: string, today: string): Promise<{ tip: HabitTip | null }> {
    const habits = await Habit.findAll({ where: { userId, isActive: true } });
    const logsByHabit = await this.logsByHabit(habits.map((h) => h.id));
    const summaries = habits.map((h) => ({
      category: h.category,
      startDate: h.startDate,
      consistency: consistencyPercentage(logsByHabit.get(h.id) ?? [], h.startDate, today),
    }));
    const tips = await HabitTip.findAll({ order: [['id', 'ASC']] });
    const tip = pickDailyTip(summaries, tips, today, (n) => Math.floor(Math.random() * n));
    return { tip };
  }

  /** Tips of the habit's category plus the general ones. */
  async habitTips(id: string, userId: string): Promise<HabitTip[]> {
    const habit = await this.ownedHabit(id, userId);
    return HabitTip.findAll({
      where: {
        [Op.or]: [{ category: null }, ...(habit.category ? [{ category: habit.category }] : [])],
      },
      order: [['id', 'ASC']],
    });
  }

  // ── Notes ─────────────────────────────────────────────────────────────────

  async listNotes(id: string, userId: string): Promise<HabitNote[]> {
    await this.ownedHabit(id, userId);
    return HabitNote.findAll({ where: { habitId: id }, order: [['createdAt', 'DESC']] });
  }

  async createNote(id: string, userId: string, text: string): Promise<HabitNote> {
    await this.ownedHabit(id, userId);
    const trimmed = text.trim();
    if (!trimmed) throw new BadRequestException('The note is empty');
    return HabitNote.create({ habitId: id, text: trimmed });
  }

  async removeNote(id: string, noteId: string, userId: string): Promise<void> {
    await this.ownedHabit(id, userId);
    const deleted = await HabitNote.destroy({ where: { id: noteId, habitId: id } });
    if (!deleted) throw new NotFoundException('Note not found');
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private async ownedHabit(id: string, userId: string): Promise<Habit> {
    const habit = await Habit.findOne({ where: { id, userId } });
    if (!habit) throw new NotFoundException('Habit not found');
    return habit;
  }

  private logsFor(habitId: string): Promise<HabitLog[]> {
    return HabitLog.findAll({ where: { habitId }, order: [['date', 'ASC']] });
  }

  private async logsByHabit(habitIds: string[]): Promise<Map<string, HabitLog[]>> {
    const map = new Map<string, HabitLog[]>();
    if (habitIds.length === 0) return map;
    const logs = await HabitLog.findAll({
      where: { habitId: { [Op.in]: habitIds } },
      order: [['date', 'ASC']],
    });
    for (const log of logs) {
      const list = map.get(log.habitId) ?? [];
      list.push(log);
      map.set(log.habitId, list);
    }
    return map;
  }

  private async upsertLog(
    habitId: string,
    date: string,
    values: Pick<HabitLog, 'completed' | 'quantity' | 'usedMinimum' | 'isGraceDay'>,
  ): Promise<HabitLog> {
    const existing = await HabitLog.findOne({ where: { habitId, date } });
    if (existing) return existing.update(values);
    return HabitLog.create({ habitId, date, ...values });
  }

  /**
   * Trims text, turns "" into null and rejects empty required fields — the
   * same cleaning as `HabitInput::clean` in Tach's Life.
   */
  private clean(dto: Partial<CreateHabitDto>, requireAll: boolean): Record<string, unknown> {
    const data: Record<string, unknown> = { ...dto };
    delete data.startDate;
    for (const key of REQUIRED_TEXT) {
      if (dto[key] === undefined && !requireAll) continue;
      const value = (dto[key] ?? '').trim();
      if (!value) throw new BadRequestException(`The field ${key} is required`);
      data[key] = value;
    }
    for (const key of OPTIONAL_TEXT) {
      if (!(key in dto)) continue;
      const value = typeof dto[key] === 'string' ? (dto[key] as string).trim() : null;
      data[key] = value ? value : null;
    }
    return data;
  }
}
