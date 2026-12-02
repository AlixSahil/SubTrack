import { Module } from '@nestjs/common';

import { RemindersModule } from '../reminders/reminders.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [RemindersModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
