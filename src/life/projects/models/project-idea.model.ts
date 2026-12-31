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

/**
 * A free Markdown "ideas" document: one general per user (`projectId` null) and one
 * per project. Unique per (user, project) via partial indexes in the migration.
 */
@Table({ tableName: 'project_ideas', underscored: true })
export class ProjectIdea extends Model {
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

  @Default('')
  @Column({ type: DataType.TEXT, allowNull: false })
  body: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  updatedAt: Date;

  @BelongsTo(() => Project)
  project: Project | null;
}
