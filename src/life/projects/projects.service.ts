import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Op, Transaction, WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { DATABASE_PROVIDER } from '../../core/config/database.provider';
import { Area, Project } from './models/project.model';
import { ChecklistItem, ProjectTask, TaskLink, TaskPriority, TaskStatus, TaskType } from './models/project-task.model';
import { ProjectNote } from './models/project-note.model';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import {
  ChecklistItemDto,
  CreateTaskDto,
  MoveTaskDto,
  TaskLinkDto,
  TaskQueryDto,
  UpdateTaskDto,
} from './dto/task.dto';
import { OPEN_STATUSES, appendPosition, completedAtFor, computeMove, effectiveArea, isHttpUrl } from './task-rules';

export type ProjectSummary = ReturnType<Project['toJSON']> & { openTaskCount: number };

const TASK_TEXT = ['nextStep', 'description', 'blockedReason'] as const;
const TASK_DATES = ['plannedDate', 'dueDate'] as const;
const PROJECT_REF = { model: Project, attributes: ['id', 'name', 'area', 'isArchived'] };
const COLUMN_ORDER: [string, string][] = [
  ['position', 'ASC'],
  ['createdAt', 'ASC'],
  ['id', 'ASC'],
];

/**
 * Projects and tasks of Tach's Life. Every query is scoped to the authenticated
 * user: anything that belongs to someone else is a 404. Business rules live in
 * `task-rules.ts`; this class only loads, applies them and saves.
 */
@Injectable()
export class ProjectsService {
  constructor(@Inject(DATABASE_PROVIDER) private readonly sequelize: Sequelize) {}

  // ── Projects ──────────────────────────────────────────────────────────────

  async listProjects(userId: string, archived = false): Promise<ProjectSummary[]> {
    const projects = await Project.findAll({
      where: { userId, isArchived: archived },
      order: [['createdAt', 'DESC']],
    });
    const counts = await this.openCounts(
      userId,
      projects.map((p) => p.id),
    );
    return projects.map((p) => ({ ...p.toJSON(), openTaskCount: counts.get(p.id) ?? 0 }));
  }

  async getProject(id: string, userId: string): Promise<ProjectSummary> {
    const project = await this.ownedProject(id, userId);
    const counts = await this.openCounts(userId, [id]);
    return { ...project.toJSON(), openTaskCount: counts.get(id) ?? 0 };
  }

  async createProject(userId: string, dto: CreateProjectDto): Promise<Project> {
    return Project.create({ ...this.cleanProject(dto), area: dto.area, userId });
  }

  /** A new area is copied to every task of the project in the same transaction. */
  async updateProject(id: string, userId: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.ownedProject(id, userId);
    await this.sequelize.transaction(async (transaction) => {
      const areaChanged = dto.area !== undefined && dto.area !== project.area;
      await project.update(this.cleanProject(dto), { transaction });
      if (areaChanged) {
        await ProjectTask.update({ area: dto.area }, { where: { userId, projectId: id }, transaction });
      }
    });
    return project;
  }

  // ── Tasks: queries ────────────────────────────────────────────────────────

  /**
   * `view=today|pending|board` → global views, which skip tasks of archived projects
   * (`board` = every status, for the general kanban).
   * `projectId` alone → every task of that project (board columns).
   */
  async listTasks(userId: string, q: TaskQueryDto): Promise<ProjectTask[]> {
    if (!q.view) {
      if (!q.projectId) throw new BadRequestException('view or projectId is required');
      await this.ownedProject(q.projectId, userId);
      return ProjectTask.findAll({
        where: { userId, projectId: q.projectId },
        order: [['status', 'ASC'], ...COLUMN_ORDER],
      });
    }

    const and: WhereOptions[] = [{ userId }];
    const archived = await Project.findAll({ where: { userId, isArchived: true }, attributes: ['id'] });
    if (archived.length) {
      and.push({ [Op.or]: [{ projectId: null }, { projectId: { [Op.notIn]: archived.map((p) => p.id) } }] });
    }
    if (q.area) and.push({ area: q.area });
    if (q.projectId) and.push({ projectId: q.projectId });

    let order: [string, string][] = [['createdAt', 'DESC']];
    if (q.view === 'today') {
      and.push({ status: { [Op.ne]: TaskStatus.DONE } });
      and.push({ [Op.or]: [{ plannedDate: { [Op.lte]: q.today } }, { dueDate: { [Op.lte]: q.today } }] });
      order = [
        ['dueDate', 'ASC NULLS LAST'],
        ['plannedDate', 'ASC NULLS LAST'],
        ['createdAt', 'ASC'],
      ];
    } else if (q.view === 'board') {
      order = [
        ['dueDate', 'ASC NULLS LAST'],
        ['createdAt', 'ASC'],
      ];
    } else {
      and.push({ status: [...OPEN_STATUSES] });
      order = [
        ['dueDate', 'ASC NULLS LAST'],
        ['createdAt', 'DESC'],
      ];
    }

    return ProjectTask.findAll({ where: { [Op.and]: and }, include: [PROJECT_REF], order });
  }

  /** The task, its project (if any) and its notes, pinned first. */
  async getTask(id: string, userId: string): Promise<ProjectTask> {
    const task = await ProjectTask.findOne({
      where: { id, userId },
      include: [PROJECT_REF, { model: ProjectNote }],
      order: [
        [{ model: ProjectNote, as: 'notes' }, 'isPinned', 'DESC'],
        [{ model: ProjectNote, as: 'notes' }, 'createdAt', 'DESC'],
      ],
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  // ── Tasks: commands ───────────────────────────────────────────────────────

  /** Only title and area are required; the task goes to the end of its column. */
  async createTask(userId: string, dto: CreateTaskDto): Promise<ProjectTask> {
    const project = dto.projectId ? await this.ownedProject(dto.projectId, userId) : null;
    const area = effectiveArea(dto.area, project);
    if (!area) throw new BadRequestException('area is required');
    const status = dto.status ?? TaskStatus.PENDING;

    const position = appendPosition(await this.column(userId, project?.id ?? null, status));
    const task = await ProjectTask.create({
      ...this.cleanTask(dto),
      title: dto.title.trim(),
      userId,
      projectId: project?.id ?? null,
      area,
      type: dto.type ?? TaskType.TASK,
      status,
      priority: dto.priority ?? TaskPriority.NORMAL,
      position,
      completedAt: completedAtFor(null, status, null, new Date()),
    });
    return this.getTask(task.id, userId);
  }

  /**
   * A change of status or project without dragging sends the task to the end of its
   * new column. With a project, the project's area wins over `dto.area`.
   */
  async updateTask(id: string, userId: string, dto: UpdateTaskDto): Promise<ProjectTask> {
    const task = await this.ownedTask(id, userId);
    const data: Record<string, unknown> = this.cleanTask(dto);
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.type) data.type = dto.type;
    if (dto.priority) data.priority = dto.priority;

    const projectId = 'projectId' in dto ? (dto.projectId ?? null) : task.projectId;
    const project = projectId ? await this.ownedProject(projectId, userId) : null;
    data.projectId = projectId;
    data.area = effectiveArea(dto.area ?? task.area, project);

    const status = dto.status ?? task.status;
    if (projectId !== task.projectId || status !== task.status) {
      data.status = status;
      data.position = appendPosition(await this.column(userId, projectId, status, id));
      data.completedAt = completedAtFor(task.status, status, task.completedAt, new Date());
    }

    await task.update(data);
    return this.getTask(id, userId);
  }

  /**
   * Drag & drop: new status and index inside the target column, saved together.
   * Both affected columns are renumbered 0..n-1 in one transaction.
   */
  async moveTask(id: string, userId: string, dto: MoveTaskDto): Promise<ProjectTask> {
    await this.sequelize.transaction(async (transaction) => {
      const task = await ProjectTask.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
      if (!task) throw new NotFoundException('Task not found');

      const sourceIds = (await this.column(userId, task.projectId, task.status, undefined, transaction)).map(
        (t) => t.id,
      );
      const targetIds =
        dto.status === task.status
          ? sourceIds
          : (await this.column(userId, task.projectId, dto.status, undefined, transaction)).map((t) => t.id);

      const updates = computeMove(
        { status: task.status, ids: sourceIds },
        { status: dto.status, ids: targetIds },
        id,
        dto.index,
      );
      const completedAt = completedAtFor(task.status, dto.status, task.completedAt, new Date());
      for (const u of updates) {
        const extra = u.id === id ? { completedAt } : {};
        await ProjectTask.update(
          { status: u.status, position: u.position, ...extra },
          { where: { id: u.id, userId }, transaction },
        );
      }
    });
    return this.getTask(id, userId);
  }

  /** Deletes the task and, by CASCADE, its notes. */
  async removeTask(id: string, userId: string): Promise<void> {
    const task = await this.ownedTask(id, userId);
    await task.destroy();
  }

  // ── Ownership (used by NotesService too) ─────────────────────────────────

  async ownedProject(id: string, userId: string): Promise<Project> {
    const project = await Project.findOne({ where: { id, userId } });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async ownedTask(id: string, userId: string): Promise<ProjectTask> {
    const task = await ProjectTask.findOne({ where: { id, userId } });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  /** A board column (user, project, status) in display order, optionally without one task. */
  private column(
    userId: string,
    projectId: string | null,
    status: TaskStatus,
    exceptId?: string,
    transaction?: Transaction,
  ): Promise<ProjectTask[]> {
    const where: WhereOptions = { userId, projectId, status };
    if (exceptId) Object.assign(where, { id: { [Op.ne]: exceptId } });
    return ProjectTask.findAll({ where, attributes: ['id', 'position'], order: COLUMN_ORDER, transaction });
  }

  private async openCounts(userId: string, projectIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (!projectIds.length) return counts;
    const open = await ProjectTask.findAll({
      where: { userId, projectId: projectIds, status: [...OPEN_STATUSES] },
      attributes: ['projectId'],
    });
    for (const t of open) counts.set(t.projectId!, (counts.get(t.projectId!) ?? 0) + 1);
    return counts;
  }

  private cleanProject(dto: Partial<CreateProjectDto & UpdateProjectDto>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('name is required');
      data.name = name;
    }
    if (dto.area !== undefined) data.area = dto.area as Area;
    if ('goal' in dto) data.goal = dto.goal?.trim() || null;
    if ('dueDate' in dto) data.dueDate = dto.dueDate || null;
    if (dto.isArchived !== undefined) data.isArchived = dto.isArchived;
    return data;
  }

  /** Optional fields only: text "" → null, dates "" → null, checklist/links normalised. */
  private cleanTask(dto: Partial<CreateTaskDto & UpdateTaskDto>): Record<string, unknown> {
    if (dto.title !== undefined && !dto.title.trim()) throw new BadRequestException('title is required');
    const data: Record<string, unknown> = {};
    for (const key of TASK_TEXT) {
      if (key in dto) data[key] = (dto[key] as string | null)?.trim() || null;
    }
    for (const key of TASK_DATES) {
      if (key in dto) data[key] = dto[key] || null;
    }
    if (dto.checklist) data.checklist = dto.checklist.map((i) => this.checklistItem(i));
    if (dto.links) data.links = dto.links.map((l) => this.link(l));
    return data;
  }

  private checklistItem(item: ChecklistItemDto): ChecklistItem {
    return { id: item.id || randomUUID(), text: item.text.trim(), isDone: !!item.isDone };
  }

  private link(link: TaskLinkDto): TaskLink {
    const url = link.url.trim();
    if (!isHttpUrl(url)) throw new BadRequestException('Links must be http(s) URLs');
    return { label: link.label.trim(), url };
  }
}
