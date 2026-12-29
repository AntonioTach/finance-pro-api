import { IsBoolean, IsDateString, IsInt, IsOptional, Min } from 'class-validator';

/** Body of POST /habits/:id/logs — creates or replaces that day's log. */
export class LogDayDto {
  /** User's LOCAL day (YYYY-MM-DD). */
  @IsDateString()
  date: string;

  @IsBoolean()
  completed: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  quantity?: number | null;

  @IsOptional()
  @IsBoolean()
  usedMinimum?: boolean;
}
