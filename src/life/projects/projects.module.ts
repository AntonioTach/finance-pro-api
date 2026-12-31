import { Module } from '@nestjs/common';
import { IdeasController, NotesController, ProjectsController, TasksController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { NotesService } from './notes.service';
import { IdeasService } from './ideas.service';
import { DatabaseModule } from '../../core/config/database.module';

/** Tach's Life projects: projects, tasks (board with drag & drop), notes and ideas documents. */
@Module({
  imports: [DatabaseModule],
  controllers: [ProjectsController, TasksController, NotesController, IdeasController],
  providers: [ProjectsService, NotesService, IdeasService],
})
export class ProjectsModule {}
