import {
  Table,
  Column,
  Model,
  PrimaryKey,
  Default,
  DataType,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { HabitCategory } from './habit.model';

/** The four "Atomic Habits" laws a tip helps with. */
export enum HabitLaw {
  OBVIOUS = 'obvious',
  ATTRACTIVE = 'attractive',
  EASY = 'easy',
  SATISFYING = 'satisfying',
}

/** Global tips (not per user), seeded by the add-habits migration. */
@Table({ tableName: 'habit_tips', underscored: true })
export class HabitTip extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  text: string;

  @Column({ type: DataType.ENUM(...Object.values(HabitLaw)), allowNull: true })
  law: HabitLaw | null;

  @Column({ type: DataType.ENUM(...Object.values(HabitCategory)), allowNull: true })
  category: HabitCategory | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;
}
