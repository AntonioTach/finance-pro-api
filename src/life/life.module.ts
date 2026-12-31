import { Module } from '@nestjs/common';
import { HabitsModule } from './habits/habits.module';
import { ProjectsModule } from './projects/projects.module';

/** Life domain ("Tach's Life" workspace). All routes live under `/api/life/*`. */
@Module({
  imports: [HabitsModule, ProjectsModule],
})
export class LifeModule {}
