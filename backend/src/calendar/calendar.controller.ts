import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { CalendarService } from './calendar.service';
import { QueryCalendarDto } from './dto/query-calendar.dto';

@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get()
  @ApiOperation({ summary: 'Get projected renewals and trial end dates for a month or range' })
  @ApiResponse({ status: 200, description: 'Calendar projection returned' })
  getCalendar(@CurrentUser() user: User, @Query() query: QueryCalendarDto) {
    return this.calendarService.getCalendar(user, query);
  }
}
