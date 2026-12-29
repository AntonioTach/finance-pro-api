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
} from 'sequelize-typescript';
import { Habit } from './habit.model';

/** One row per habit and LOCAL day (YYYY-MM-DD), unique (habit_id, date). */
@Table({ tableName: 'habit_logs', underscored: true })
export class HabitLog extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Habit)
  @Column({ type: DataType.UUID, allowNull: false, field: 'habit_id' })
  habitId: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  date: string;

  @Column({ type: DataType.BOOLEAN, allowNull: false })
  completed: boolean;

  @Column({ type: DataType.INTEGER, allowNull: true })
  quantity: number | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false, field: 'used_minimum' })
  usedMinimum: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false, field: 'is_grace_day' })
  isGraceDay: boolean;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => Habit)
  habit: Habit;
}
