import { IsBoolean, IsDateString, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';

/** Query `?today=YYYY-MM-DD[&archived=true]`. "Today" comes from the client's local day. */
export class TodayQueryDto {
  @IsDateString()
  today: string;

  // Implicit conversion would turn the string "false" into true, so parse it explicitly.
  @IsOptional()
  @Transform(({ obj }) => obj.archived === true || obj.archived === 'true')
  @IsBoolean()
  archived?: boolean;
}

/** Body `{ today }` of POST /habits/:id/grace-day. */
export class TodayBodyDto {
  @IsDateString()
  today: string;
}
