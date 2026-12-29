import { Module } from '@nestjs/common';
import { HabitsController } from './habits.controller';
import { HabitsService } from './habits.service';
import { DatabaseModule } from '../../core/config/database.module';

/** Tach's Life workspace: habits, daily logs, grace day, notes and tips. */
@Module({
  imports: [DatabaseModule],
  controllers: [HabitsController],
  providers: [HabitsService],
})
export class HabitsModule {}
