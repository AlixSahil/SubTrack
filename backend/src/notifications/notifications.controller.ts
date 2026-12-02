import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Optional,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
  forwardRef,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { User } from '../generated/prisma/client';
import { ReminderSchedulerService } from '../reminders/reminder-scheduler.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@UseGuards(SupabaseAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    @Optional()
    @Inject(forwardRef(() => ReminderSchedulerService))
    private readonly reminderScheduler?: ReminderSchedulerService,
  ) {}

  @Post('register-device')
  @ApiOperation({ summary: 'Register or refresh an Expo push notification device token' })
  @ApiResponse({ status: 201, description: 'Device push token registered' })
  registerDevice(@CurrentUser() user: User, @Body() dto: RegisterDeviceDto) {
    return this.notificationsService.registerDevice(user, dto);
  }

  @Get('devices')
  @ApiOperation({ summary: 'List registered push notification devices for user' })
  @ApiResponse({ status: 200, description: 'Registered devices returned' })
  listDevices(@CurrentUser() user: User) {
    return this.notificationsService.listDevices(user.id);
  }

  @Delete('devices/:id')
  @ApiOperation({ summary: 'Remove a registered notification device' })
  @ApiResponse({ status: 200, description: 'Device removed' })
  removeDevice(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.notificationsService.removeDevice(user.id, id);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get notification preferences and registered devices' })
  @ApiResponse({ status: 200, description: 'Preferences returned' })
  getPreferences(@CurrentUser() user: User) {
    return this.notificationsService.getPreferences(user);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update notification preferences and reschedule active reminders' })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  async updatePreferences(
    @CurrentUser() user: User,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    const result = await this.notificationsService.updatePreferences(user, dto);
    if (this.reminderScheduler) {
      await this.reminderScheduler.rescheduleAllForUser(user.id);
    }
    return result;
  }

  @Get('logs')
  @ApiOperation({ summary: 'List recent reminder delivery logs for user' })
  @ApiResponse({ status: 200, description: 'Delivery logs returned' })
  listLogs(@CurrentUser() user: User) {
    return this.notificationsService.listLogs(user.id);
  }
}
