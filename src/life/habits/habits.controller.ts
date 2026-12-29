import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { HabitsService } from './habits.service';
import { CreateHabitDto } from './dto/create-habit.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';
import { LogDayDto } from './dto/log-day.dto';
import { TodayBodyDto, TodayQueryDto } from './dto/today.dto';
import { CreateNoteDto } from './dto/create-note.dto';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { GetUser } from '../../core/common/decorators/get-user.decorator';
import { User } from '../../core/users/models/user.model';

/** Tach's Life habits (`/api/life/habits`). "Today" is the client's local day (`?today=` / body). */
@Controller('life/habits')
@UseGuards(JwtAuthGuard)
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  // Declared before ':id' so "tips" isn't taken as a habit id.
  @Get('tips/daily')
  dailyTip(@GetUser() user: User, @Query() q: TodayQueryDto) {
    return this.habitsService.dailyTip(user.id, q.today);
  }

  @Get()
  findAll(@GetUser() user: User, @Query() q: TodayQueryDto) {
    return this.habitsService.findAll(user.id, q.today, q.archived ?? false);
  }

  @Post()
  create(@GetUser() user: User, @Body() dto: CreateHabitDto) {
    return this.habitsService.create(user.id, dto);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Query() q: TodayQueryDto) {
    return this.habitsService.findOne(id, user.id, q.today);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: UpdateHabitDto) {
    return this.habitsService.update(id, user.id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.habitsService.remove(id, user.id);
  }

  @Post(':id/archive')
  @HttpCode(200)
  archive(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.habitsService.setActive(id, user.id, false);
  }

  @Post(':id/unarchive')
  @HttpCode(200)
  unarchive(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.habitsService.setActive(id, user.id, true);
  }

  @Post(':id/logs')
  @HttpCode(200)
  logDay(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: LogDayDto) {
    return this.habitsService.logDay(id, user.id, dto);
  }

  @Post(':id/grace-day')
  @HttpCode(200)
  graceDay(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: TodayBodyDto) {
    return this.habitsService.useGraceDay(id, user.id, dto.today);
  }

  @Get(':id/tips')
  habitTips(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.habitsService.habitTips(id, user.id);
  }

  @Get(':id/notes')
  listNotes(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.habitsService.listNotes(id, user.id);
  }

  @Post(':id/notes')
  createNote(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User, @Body() dto: CreateNoteDto) {
    return this.habitsService.createNote(id, user.id, dto.text);
  }

  @Delete(':id/notes/:noteId')
  removeNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('noteId', ParseUUIDPipe) noteId: string,
    @GetUser() user: User,
  ) {
    return this.habitsService.removeNote(id, noteId, user.id);
  }
}
