import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';

import { isValidTimeZone } from '../common/utils/timezone.util';
import { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReminderSchedulerService } from '../reminders/reminder-scheduler.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly reminderScheduler?: ReminderSchedulerService,
  ) {}

  async getProfile(userId: string): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
    if (dto.timezone !== undefined && !isValidTimeZone(dto.timezone.trim())) {
      throw new BadRequestException(`Invalid IANA timezone: ${dto.timezone}`);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.preferredCurrency !== undefined
          ? { preferredCurrency: dto.preferredCurrency.toUpperCase() }
          : {}),
        ...(dto.timezone !== undefined ? { timezone: dto.timezone.trim() } : {}),
        ...(dto.notificationsEnabled !== undefined
          ? { notificationsEnabled: dto.notificationsEnabled }
          : {}),
        ...(dto.defaultReminderDays !== undefined
          ? {
              defaultReminderDays: Array.from(new Set(dto.defaultReminderDays)).sort(
                (a, b) => b - a,
              ),
            }
          : {}),
        ...(dto.onboardingCompleted !== undefined
          ? { onboardingCompleted: dto.onboardingCompleted }
          : {}),
      },
    });

    if (
      this.reminderScheduler &&
      (dto.timezone !== undefined ||
        dto.notificationsEnabled !== undefined ||
        dto.defaultReminderDays !== undefined)
    ) {
      await this.reminderScheduler.rescheduleAllForUser(userId);
    }

    return updated;
  }

  async deleteAccount(userId: string): Promise<{ deleted: true; userId: string }> {
    if (this.reminderScheduler) {
      const subs =
        (await this.prisma.subscription?.findMany?.({
          where: { userId },
          select: { id: true },
        })) ?? [];
      for (const sub of subs) {
        await this.reminderScheduler.removeSubscriptionJobs(sub.id);
      }
    }

    await this.prisma.user.delete({
      where: { id: userId },
    });
    this.logger.log(`Account purged for userId=${userId}`);
    return { deleted: true, userId };
  }
}
