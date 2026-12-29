import { Module } from '@nestjs/common';
import { HabitsModule } from './habits/habits.module';

/** Life domain ("Tach's Life" workspace). All routes live under `/api/life/*`. */
@Module({
  imports: [HabitsModule],
})
export class LifeModule {}
