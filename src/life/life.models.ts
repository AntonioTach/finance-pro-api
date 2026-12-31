import { Habit } from './habits/models/habit.model';
import { HabitLog } from './habits/models/habit-log.model';
import { HabitTip } from './habits/models/habit-tip.model';
import { HabitNote } from './habits/models/habit-note.model';
import { Project } from './projects/models/project.model';
import { ProjectTask } from './projects/models/project-task.model';
import { ProjectNote } from './projects/models/project-note.model';
import { ProjectIdea } from './projects/models/project-idea.model';

/** Every Sequelize model of the life domain (registered by the composition root). */
export const LIFE_MODELS = [Habit, HabitLog, HabitTip, HabitNote, Project, ProjectTask, ProjectNote, ProjectIdea];
