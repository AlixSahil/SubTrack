import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { isValidTimeZone } from '../common/utils/timezone.util';
import { User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async registerDevice(user: User, dto: RegisterDeviceDto) {
    const timezone = dto.timezone?.trim() || user.timezone || 'Asia/Kolkata';
    if (!isValidTimeZone(timezone)) {
      throw new BadRequestException(`Invalid IANA timezone: ${timezone}`);
    }

    return this.prisma.notificationDevice.upsert({
      where: { pushToken: dto.pushToken },
      update: {
        userId: user.id,
        platform: dto.platform,
        deviceName: dto.deviceName?.trim() || null,
        timezone,
        isActive: true,
      },
      create: {
        userId: user.id,
        pushToken: dto.pushToken,
        platform: dto.platform,
        deviceName: dto.deviceName?.trim() || null,
        timezone,
        isActive: true,
      },
    });
  }

  async listDevices(userId: string) {
    return this.prisma.notificationDevice.findMany({
      where: { userId, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async removeDevice(userId: string, deviceId: string) {
    const existing = await this.prisma.notificationDevice.findFirst({
      where: { id: deviceId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Notification device not found.');
    }

    await this.prisma.notificationDevice.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  async deactivateDevices(deviceIds: string[]): Promise<void> {
    if (deviceIds.length === 0) return;
    await this.prisma.notificationDevice.deleteMany({
      where: { id: { in: deviceIds } },
    });
  }

  async getPreferences(user: User) {
    const devices = await this.listDevices(user.id);
    return {
      notificationsEnabled: user.notificationsEnabled,
      defaultReminderDays: user.defaultReminderDays,
      timezone: user.timezone,
      devices,
    };
  }

  async updatePreferences(user: User, dto: UpdateNotificationPreferencesDto) {
    if (dto.timezone !== undefined && !isValidTimeZone(dto.timezone.trim())) {
      throw new BadRequestException(`Invalid IANA timezone: ${dto.timezone}`);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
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
        ...(dto.timezone !== undefined ? { timezone: dto.timezone.trim() } : {}),
      },
    });

    const devices = await this.listDevices(user.id);
    return {
      notificationsEnabled: updatedUser.notificationsEnabled,
      defaultReminderDays: updatedUser.defaultReminderDays,
      timezone: updatedUser.timezone,
      devices,
    };
  }

  async listLogs(userId: string) {
    return this.prisma.notificationLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
