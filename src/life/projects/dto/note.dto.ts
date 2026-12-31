import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { NoteType } from '../models/project-note.model';

/** Body of POST /life/notes: exactly one of `projectId` / `taskId` (checked in the service). */
export class CreateNoteDto {
  @IsOptional() @IsUUID() projectId?: string;
  @IsOptional() @IsUUID() taskId?: string;
  @IsOptional() @IsEnum(NoteType) type?: NoteType;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsBoolean() isPinned?: boolean;
}

/** Body of PATCH /life/notes/:id. The owner (project/task) cannot change. */
export class UpdateNoteDto {
  @IsOptional() @IsEnum(NoteType) type?: NoteType;
  @IsOptional() @IsString() @IsNotEmpty() title?: string;
  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsBoolean() isPinned?: boolean;
}

/** Query of GET /life/notes: `projectId` (its notes + its tasks' notes) or `taskId`. */
export class NoteQueryDto {
  @IsOptional() @IsUUID() projectId?: string;
  @IsOptional() @IsUUID() taskId?: string;
  @IsOptional() @IsEnum(NoteType) type?: NoteType;
}
