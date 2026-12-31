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
import { ProjectTask } from './project-task.model';

export enum Area {
  WORK = 'work',
  SCHOOL = 'school',
  PERSONAL = 'personal',
}

/** A project groups tasks and notes. Projects are archived, never deleted. */
@Table({ tableName: 'projects', underscored: true })
export class Project extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  userId: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  area: Area;

  @Column({ type: DataType.TEXT, allowNull: true })
  goal: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true, field: 'due_date' })
  dueDate: string | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false, field: 'is_archived' })
  isArchived: boolean;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => User)
  user: User;

  @HasMany(() => ProjectTask)
  tasks: ProjectTask[];
}
