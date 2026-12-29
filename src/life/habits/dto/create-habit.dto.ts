import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';
import { HabitCategory, HabitComplexity } from '../models/habit.model';

/**
 * Body of POST /habits. Optional text fields accept null or "" (cleaned to null
 * in the service). On PATCH every field is optional and `startDate` is ignored.
 */
export class CreateHabitDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  purpose: string;

  @IsString()
  @IsNotEmpty()
  minimumVersion: string;

  @IsEnum(HabitComplexity)
  complexity: HabitComplexity;

  @IsOptional()
  @IsEnum(HabitCategory)
  category?: HabitCategory | null;

  @IsDateString()
  startDate: string;

  @IsOptional() @IsString() goalDescription?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== '')
  @IsDateString()
  goalTargetDate?: string | null;

  @IsOptional() @IsString() anchorHabit?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== '')
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'reminderTime must be HH:MM' })
  reminderTime?: string | null;

  @IsOptional() @IsString() reminderContext?: string | null;
  @IsOptional() @IsString() ifObstacle?: string | null;
  @IsOptional() @IsString() thenSolution?: string | null;
  @IsOptional() @IsString() unit?: string | null;
  @IsOptional() @IsString() pairedReward?: string | null;
}
