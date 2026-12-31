import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { NotesService } from './notes.service';
import { IdeasService } from './ideas.service';
import { SaveIdeasDto } from './dto/ideas.dto';
import { CreateProjectDto, ProjectQueryDto, UpdateProjectDto } from './dto/project.dto';
import { CreateTaskDto, MoveTaskDto, TaskQueryDto, UpdateTaskDto } from './dto/task.dto';
import { CreateNoteDto, NoteQueryDto, UpdateNoteDto } from './dto/note.dto';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { GetUser } from '../../core/common/decorators/get-user.decorator';
import { User } from '../../core/users/models/user.model';

// No @HttpCode(204) anywhere: the web ApiService unwraps `{ success, data }` and breaks on empty bodies.

/** `/api/life/projects` — archived via PATCH `{ isArchived }`, never deleted. */
@Controller('life/projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Get()
  findAll(@GetUser() user: User, @Query() q: ProjectQueryDto) {
    return this.service.listProjects(user.id, q.archived ?? false);
  }

  @Post()
  create(@GetUser() user: User, @Body() dto: CreateProjectDto) {
    return this.service.createProject(user.id, dto);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.getProject(id, user.id);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: UpdateProjectDto) {
    return this.service.updateProject(id, user.id, dto);
  }
}

/** `/api/life/tasks` — "today" is the client's local day (`?today=`). */
@Controller('life/tasks')
@UseGuards(JwtAuthGuard)
export class TasksController {
  constructor(private readonly service: ProjectsService) {}

  @Get()
  findAll(@GetUser() user: User, @Query() q: TaskQueryDto) {
    return this.service.listTasks(user.id, q);
  }

  @Post()
  create(@GetUser() user: User, @Body() dto: CreateTaskDto) {
    return this.service.createTask(user.id, dto);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.getTask(id, user.id);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: UpdateTaskDto) {
    return this.service.updateTask(id, user.id, dto);
  }

  /** Drag & drop: status + index in one request. */
  @Patch(':id/move')
  move(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: MoveTaskDto) {
    return this.service.moveTask(id, user.id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.removeTask(id, user.id);
  }
}

/** `/api/life/notes` — `?projectId=` or `?taskId=`. */
@Controller('life/notes')
@UseGuards(JwtAuthGuard)
export class NotesController {
  constructor(private readonly service: NotesService) {}

  @Get()
  findAll(@GetUser() user: User, @Query() q: NoteQueryDto) {
    return this.service.list(user.id, q);
  }

  @Post()
  create(@GetUser() user: User, @Body() dto: CreateNoteDto) {
    return this.service.create(user.id, dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: UpdateNoteDto) {
    return this.service.update(id, user.id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.service.remove(id, user.id);
  }
}

/** `/api/life/ideas` — free Markdown documents: one general + one per project. */
@Controller('life/ideas')
@UseGuards(JwtAuthGuard)
export class IdeasController {
  constructor(private readonly service: IdeasService) {}

  /** The general document + the non-empty documents of active projects. */
  @Get()
  overview(@GetUser() user: User) {
    return this.service.overview(user.id);
  }

  @Get('general')
  getGeneral(@GetUser() user: User) {
    return this.service.get(user.id, null);
  }

  @Patch('general')
  saveGeneral(@GetUser() user: User, @Body() dto: SaveIdeasDto) {
    return this.service.save(user.id, null, dto.body);
  }

  @Get('projects/:projectId')
  getProject(@Param('projectId', ParseUUIDPipe) projectId: string, @GetUser() user: User) {
    return this.service.get(user.id, projectId);
  }

  @Patch('projects/:projectId')
  saveProject(@Param('projectId', ParseUUIDPipe) projectId: string, @GetUser() user: User, @Body() dto: SaveIdeasDto) {
    return this.service.save(user.id, projectId, dto.body);
  }
}
