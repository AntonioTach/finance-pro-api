import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Op, WhereOptions } from 'sequelize';
import { ProjectNote, NoteType } from './models/project-note.model';
import { ProjectTask } from './models/project-task.model';
import { CreateNoteDto, NoteQueryDto, UpdateNoteDto } from './dto/note.dto';
import { ProjectsService } from './projects.service';

const ORDER: [string, string][] = [
  ['isPinned', 'DESC'],
  ['createdAt', 'DESC'],
];

/** Notes of a project or of a task — exactly one of them. Scoped to the user (else 404). */
@Injectable()
export class NotesService {
  constructor(private readonly projects: ProjectsService) {}

  /**
   * `projectId` → the project's notes plus those of its tasks (each with `task: {id, title}`
   * so the UI shows where it comes from). `taskId` → that task's notes. Pinned first.
   */
  async list(userId: string, q: NoteQueryDto): Promise<ProjectNote[]> {
    this.exactlyOneParent(q);
    const and: WhereOptions[] = [{ userId }];
    if (q.projectId) {
      await this.projects.ownedProject(q.projectId, userId);
      const tasks = await ProjectTask.findAll({ where: { userId, projectId: q.projectId }, attributes: ['id'] });
      and.push({ [Op.or]: [{ projectId: q.projectId }, { taskId: tasks.map((t) => t.id) }] });
    } else {
      await this.projects.ownedTask(q.taskId!, userId);
      and.push({ taskId: q.taskId });
    }
    if (q.type) and.push({ type: q.type });
    return ProjectNote.findAll({
      where: { [Op.and]: and },
      include: [{ model: ProjectTask, attributes: ['id', 'title'] }],
      order: ORDER,
    });
  }

  async create(userId: string, dto: CreateNoteDto): Promise<ProjectNote> {
    this.exactlyOneParent(dto);
    if (dto.projectId) await this.projects.ownedProject(dto.projectId, userId);
    if (dto.taskId) await this.projects.ownedTask(dto.taskId, userId);
    return ProjectNote.create({
      userId,
      projectId: dto.projectId ?? null,
      taskId: dto.taskId ?? null,
      type: dto.type ?? NoteType.NOTE,
      title: this.title(dto.title),
      body: dto.body ?? '',
      isPinned: dto.isPinned ?? false,
    });
  }

  async update(id: string, userId: string, dto: UpdateNoteDto): Promise<ProjectNote> {
    const note = await this.owned(id, userId);
    const data: Record<string, unknown> = { ...dto };
    if (dto.title !== undefined) data.title = this.title(dto.title);
    await note.update(data);
    return note;
  }

  async remove(id: string, userId: string): Promise<void> {
    const note = await this.owned(id, userId);
    await note.destroy();
  }

  private async owned(id: string, userId: string): Promise<ProjectNote> {
    const note = await ProjectNote.findOne({ where: { id, userId } });
    if (!note) throw new NotFoundException('Note not found');
    return note;
  }

  private exactlyOneParent(ref: { projectId?: string; taskId?: string }): void {
    if (!ref.projectId === !ref.taskId) {
      throw new BadRequestException('A note belongs to exactly one of projectId or taskId');
    }
  }

  private title(value: string): string {
    const title = value.trim();
    if (!title) throw new BadRequestException('title is required');
    return title;
  }
}
