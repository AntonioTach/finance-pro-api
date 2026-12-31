import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Area } from '../models/project.model';
import { TaskPriority, TaskStatus, TaskType } from '../models/project-task.model';

const HTTP_URL = { protocols: ['http', 'https'], require_protocol: true, require_tld: false };

export class ChecklistItemDto {
  /** Client-generated; the server fills it in when missing. */
  @IsOptional() @IsString() id?: string;
  @IsString() @IsNotEmpty() text: string;
  @IsOptional() @IsBoolean() isDone?: boolean;
}

export class TaskLinkDto {
  @IsString() @IsNotEmpty() label: string;
  @IsUrl(HTTP_URL, { message: 'url must be an http(s) URL' }) url: string;
}

/** Fields shared by create and update (all optional here). */
class TaskFieldsDto {
  @IsOptional() @IsUUID() projectId?: string | null;
  @IsOptional() @IsEnum(TaskType) type?: TaskType;
  @IsOptional() @IsEnum(TaskStatus) status?: TaskStatus;
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @IsString() nextStep?: string | null;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsString() blockedReason?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== '')
  @IsDateString()
  plannedDate?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== '')
  @IsDateString()
  dueDate?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemDto)
  checklist?: ChecklistItemDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TaskLinkDto)
  links?: TaskLinkDto[];
}

/**
 * Body of POST /life/tasks: only `title` and `area` are required (defaults: task,
 * pending, normal). With `projectId` the area is inherited, so it may be omitted.
 */
export class CreateTaskDto extends TaskFieldsDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @ValidateIf((o) => !o.projectId || o.area !== undefined)
  @IsEnum(Area)
  area?: Area;
}

/** Body of PATCH /life/tasks/:id. `projectId: null` detaches it from its project. */
export class UpdateTaskDto extends TaskFieldsDto {
  @IsOptional() @IsString() @IsNotEmpty() title?: string;
  @IsOptional() @IsEnum(Area) area?: Area;
}

/** Body of PATCH /life/tasks/:id/move: new status + index inside that column, in one request. */
export class MoveTaskDto {
  @IsEnum(TaskStatus)
  status: TaskStatus;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  index: number;
}

export const TASK_VIEWS = ['today', 'pending', 'ideas'] as const;
export type TaskView = (typeof TASK_VIEWS)[number];

/**
 * Query of GET /life/tasks. Global views (`view`) skip tasks of archived projects;
 * `projectId` without a view returns every task of that project (board + ideas tab).
 */
export class TaskQueryDto {
  @IsOptional() @IsIn(TASK_VIEWS) view?: TaskView;

  /** Client's local day; required by `view=today`. */
  @ValidateIf((o) => o.view === 'today' || o.today !== undefined)
  @IsDateString()
  today?: string;

  @IsOptional() @IsEnum(Area) area?: Area;
  @IsOptional() @IsUUID() projectId?: string;
}
