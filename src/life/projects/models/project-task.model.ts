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
import { Area, Project } from './project.model';
import { ProjectNote } from './project-note.model';

export enum TaskType {
  TASK = 'task',
  BUG = 'bug',
  DOCUMENTATION = 'documentation',
}

export enum TaskStatus {
  IDEA = 'idea',
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  IN_REVIEW = 'in_review',
  DONE = 'done',
}

export enum TaskPriority {
  NORMAL = 'normal',
  HIGH = 'high',
}

export interface ChecklistItem {
  id: string;
  text: string;
  isDone: boolean;
}

export interface TaskLink {
  label: string;
  url: string;
}

/**
 * A to-do. It may live without a project; with one it inherits the project's area.
 * `position` = order inside its board column (user, project, status).
 * Blocked = `blockedReason` has text (it is not a status).
 */
@Table({ tableName: 'project_tasks', underscored: true })
export class ProjectTask extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false, field: 'user_id' })
  userId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true, field: 'project_id' })
  projectId: string | null;

  @Column({ type: DataType.STRING(20), allowNull: false })
  area: Area;

  @Column({ type: DataType.TEXT, allowNull: false })
  title: string;

  @Default(TaskType.TASK)
  @Column({ type: DataType.STRING(20), allowNull: false })
  type: TaskType;

  @Default(TaskStatus.PENDING)
  @Column({ type: DataType.STRING(20), allowNull: false })
  status: TaskStatus;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  position: number;

  @Default(TaskPriority.NORMAL)
  @Column({ type: DataType.STRING(20), allowNull: false })
  priority: TaskPriority;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'next_step' })
  nextStep: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true, field: 'planned_date' })
  plannedDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true, field: 'due_date' })
  dueDate: string | null;

  @Column({ type: DataType.TEXT, allowNull: true, field: 'blocked_reason' })
  blockedReason: string | null;

  @Default([])
  @Column({ type: DataType.JSONB, allowNull: false })
  checklist: ChecklistItem[];

  @Default([])
  @Column({ type: DataType.JSONB, allowNull: false })
  links: TaskLink[];

  @Column({ type: DataType.DATE, allowNull: true, field: 'completed_at' })
  completedAt: Date | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => Project)
  project: Project | null;

  @HasMany(() => ProjectNote)
  notes: ProjectNote[];
}
