import { BullModule } from '@nestjs/bullmq';
import { Module, forwardRef } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { ReminderProcessor } from './reminder.processor';
import { ReminderSchedulerService } from './reminder-scheduler.service';
import { REMINDER_QUEUE_NAME } from './reminders.constants';

const isTestEnv = process.env.NODE_ENV === 'test';

@Module({
  imports: [
    ...(isTestEnv
      ? []
      : [
          BullModule.registerQueue({
            name: REMINDER_QUEUE_NAME,
          }),
        ]),
    forwardRef(() => NotificationsModule),
  ],
  providers: [
    ReminderSchedulerService,
    ...(isTestEnv ? [] : [ReminderProcessor]),
  ],
  exports: [ReminderSchedulerService],
})
export class RemindersModule {}
