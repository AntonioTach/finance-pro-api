import {
  Table,
  Column,
  Model,
  PrimaryKey,
  Default,
  DataType,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript';
import { User } from '../../../core/users/models/user.model';
import { HabitLog } from './habit-log.model';
import { HabitNote } from './habit-note.model';

export enum HabitComplexity {
  SIMPLE = 'simple',
  MODERATE = 'moderate',
  COMPLEX = 'complex',
}

export enum HabitCategory {
  LECTURA = 'lectura',
  EJERCICIO = 'ejercicio',
  MINDFULNESS = 'mindfulness',
  TRABAJO = 'trabajo',
  SALUD = 'salud',
  OTRO = 'otro',
}

/** A habit and its "Atomic Habits" plan (minimum version, anchor, if→then, reward…). */
@Table({ tableName: 'habits', underscored: true })
export class Habit extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  userId: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  purpose: string;

  @Column({ type: DataType.TEXT, allowNull: false, field: 'minimum_version' })
  minimumVersion: string;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'goal_description' })
  goalDescription: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true, field: 'goal_target_date' })
  goalTargetDate: string | null;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'anchor_habit' })
  anchorHabit: string | null;

  /** "HH:MM" */
  @Column({ type: DataType.STRING(5), allowNull: true, field: 'reminder_time' })
  reminderTime: string | null;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'reminder_context' })
  reminderContext: string | null;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'if_obstacle' })
  ifObstacle: string | null;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'then_solution' })
  thenSolution: string | null;

  /** Optional unit (e.g. "páginas"): enables logging a quantity per day. */
  @Column({ type: DataType.TEXT, allowNull: true })
  unit: string | null;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'paired_reward' })
  pairedReward: string | null;

  @Column({ type: DataType.ENUM(...Object.values(HabitComplexity)), allowNull: false })
  complexity: HabitComplexity;

  @Column({ type: DataType.ENUM(...Object.values(HabitCategory)), allowNull: true })
  category: HabitCategory | null;

  @Column({ type: DataType.DATEONLY, allowNull: false, field: 'start_date' })
  startDate: string;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false, field: 'is_active' })
  isActive: boolean;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => User)
  user: User;

  @HasMany(() => HabitLog, { onDelete: 'CASCADE' })
  logs: HabitLog[];

  @HasMany(() => HabitNote, { onDelete: 'CASCADE' })
  notes: HabitNote[];
}
