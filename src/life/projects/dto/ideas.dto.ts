import { IsString, MaxLength } from 'class-validator';

/** Body of PATCH /life/ideas/general and /life/ideas/projects/:projectId (Markdown). */
export class SaveIdeasDto {
  @IsString()
  @MaxLength(200_000)
  body: string;
}
