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

@Table({ tableName: 'habit_notes', underscored: true })
export class HabitNote extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Habit)
  @Column({ type: DataType.UUID, allowNull: false, field: 'habit_id' })
  habitId: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  text: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => Habit)
  habit: Habit;
}
