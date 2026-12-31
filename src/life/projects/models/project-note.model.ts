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
import { User } from '../../../core/users/models/user.model';
import { Project } from './project.model';
import { ProjectTask } from './project-task.model';

export enum NoteType {
  NOTE = 'note',
  DECISION = 'decision',
  MEETING = 'meeting',
}

/** A note of exactly one project or one task (DB CHECK). Body is Markdown, shown as plain text. */
@Table({ tableName: 'project_notes', underscored: true })
export class ProjectNote extends Model {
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

  @ForeignKey(() => ProjectTask)
  @Column({ type: DataType.UUID, allowNull: true, field: 'task_id' })
  taskId: string | null;

  @Default(NoteType.NOTE)
  @Column({ type: DataType.STRING(20), allowNull: false })
  type: NoteType;

  @Column({ type: DataType.TEXT, allowNull: false })
  title: string;

  @Default('')
  @Column({ type: DataType.TEXT, allowNull: false })
  body: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false, field: 'is_pinned' })
  isPinned: boolean;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => Project)
  project: Project | null;

  @BelongsTo(() => ProjectTask)
  task: ProjectTask | null;
}
