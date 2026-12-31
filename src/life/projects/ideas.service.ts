import { Injectable } from '@nestjs/common';
import { Op } from 'sequelize';
import { ProjectIdea } from './models/project-idea.model';
import { Project } from './models/project.model';
import { ProjectsService } from './projects.service';

export interface IdeaDoc {
  projectId: string | null;
  body: string;
  updatedAt: Date | null;
}

export interface IdeasOverview {
  general: IdeaDoc;
  /** Non-empty documents of non-archived projects. */
  projects: (IdeaDoc & { project: { id: string; name: string; area: string } })[];
}

/** "Ideas" are free Markdown documents: one general per user and one per project. */
@Injectable()
export class IdeasService {
  constructor(private readonly projects: ProjectsService) {}

  async overview(userId: string): Promise<IdeasOverview> {
    const general = await this.get(userId, null);
    const docs = await ProjectIdea.findAll({
      where: { userId, projectId: { [Op.ne]: null }, body: { [Op.ne]: '' } },
      include: [{ model: Project, where: { isArchived: false }, attributes: ['id', 'name', 'area'] }],
      order: [['updatedAt', 'DESC']],
    });
    return {
      general,
      projects: docs.map((d) => ({
        projectId: d.projectId,
        body: d.body,
        updatedAt: d.updatedAt,
        project: { id: d.project!.id, name: d.project!.name, area: d.project!.area },
      })),
    };
  }

  /** The document (empty if never written). A project of someone else is a 404. */
  async get(userId: string, projectId: string | null): Promise<IdeaDoc> {
    if (projectId) await this.projects.ownedProject(projectId, userId);
    const doc = await ProjectIdea.findOne({ where: { userId, projectId } });
    return { projectId, body: doc?.body ?? '', updatedAt: doc?.updatedAt ?? null };
  }

  async save(userId: string, projectId: string | null, body: string): Promise<IdeaDoc> {
    if (projectId) await this.projects.ownedProject(projectId, userId);
    const existing = await ProjectIdea.findOne({ where: { userId, projectId } });
    const doc = existing ? await existing.update({ body }) : await ProjectIdea.create({ userId, projectId, body });
    return { projectId, body: doc.body, updatedAt: doc.updatedAt };
  }
}
