import { IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { Area } from '../models/project.model';

/** Body of POST /life/projects. Optional text/date fields accept null or "" (→ null). */
export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEnum(Area)
  area: Area;

  @IsOptional() @IsString() goal?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== '')
  @IsDateString()
  dueDate?: string | null;
}

/** Body of PATCH /life/projects/:id. Changing `area` also changes the area of its tasks. */
export class UpdateProjectDto {
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
  @IsOptional() @IsEnum(Area) area?: Area;
  @IsOptional() @IsString() goal?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== '')
  @IsDateString()
  dueDate?: string | null;

  @IsOptional() @IsBoolean() isArchived?: boolean;
}

/** Query `?archived=true` of GET /life/projects. */
export class ProjectQueryDto {
  // Implicit conversion would turn the string "false" into true, so parse it explicitly.
  @IsOptional()
  @Transform(({ obj }) => obj.archived === true || obj.archived === 'true')
  @IsBoolean()
  archived?: boolean;
}
