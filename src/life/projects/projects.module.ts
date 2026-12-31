import { Module } from '@nestjs/common';
import { NotesController, ProjectsController, TasksController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { NotesService } from './notes.service';
import { DatabaseModule } from '../../core/config/database.module';

/** Tach's Life projects: projects, tasks (board with drag & drop) and notes. */
@Module({
  imports: [DatabaseModule],
  controllers: [ProjectsController, TasksController, NotesController],
  providers: [ProjectsService, NotesService],
})
export class ProjectsModule {}
