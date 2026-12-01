import { Injectable, Logger } from '@nestjs/common';

import { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
    return this.prisma.user.update({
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
  }

  async deleteAccount(userId: string): Promise<{ deleted: true; userId: string }> {
    await this.prisma.user.delete({
      where: { id: userId },
    });
    this.logger.log(`Account purged for userId=${userId}`);
    return { deleted: true, userId };
  }
}
