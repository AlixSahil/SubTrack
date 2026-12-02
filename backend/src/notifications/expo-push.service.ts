import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Expo, { type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';

export interface PushDispatchItem {
  deviceId: string;
  pushToken: string;
}

export interface PushDispatchResult {
  sentCount: number;
  invalidDeviceIds: string[];
  failedMessages: string[];
}

@Injectable()
export class ExpoPushService {
  private readonly logger = new Logger(ExpoPushService.name);
  private readonly expo: Expo;

  constructor(configService: ConfigService) {
    const accessToken = configService.get<string>('EXPO_ACCESS_TOKEN')?.trim();
    this.expo = new Expo(accessToken ? { accessToken } : undefined);
  }

  async sendToDevices(
    devices: PushDispatchItem[],
    payload: { title: string; body: string; data?: Record<string, unknown> },
  ): Promise<PushDispatchResult> {
    const invalidDeviceIds: string[] = [];
    const failedMessages: string[] = [];
    const validTargets: { deviceId: string; message: ExpoPushMessage }[] = [];

    for (const device of devices) {
      if (!Expo.isExpoPushToken(device.pushToken)) {
        invalidDeviceIds.push(device.deviceId);
        continue;
      }
      validTargets.push({
        deviceId: device.deviceId,
        message: {
          to: device.pushToken,
          sound: 'default',
          priority: 'high',
          title: payload.title,
          body: payload.body,
          data: payload.data,
        },
      });
    }

    if (validTargets.length === 0) {
      return { sentCount: 0, invalidDeviceIds, failedMessages };
    }

    let sentCount = 0;
    const chunks = this.expo.chunkPushNotifications(validTargets.map((t) => t.message));

    let offset = 0;
    for (const chunk of chunks) {
      const tickets: ExpoPushTicket[] = await this.expo.sendPushNotificationsAsync(chunk);
      for (let i = 0; i < tickets.length; i++) {
        const ticket = tickets[i];
        const target = validTargets[offset + i];
        if (ticket.status === 'ok') {
          sentCount++;
          continue;
        }

        const errorCode = ticket.details?.error;
        if (errorCode === 'DeviceNotRegistered') {
          if (target) invalidDeviceIds.push(target.deviceId);
        } else {
          const msg = ticket.message || errorCode || 'Expo push delivery error';
          failedMessages.push(msg);
          this.logger.warn(`Expo push ticket failure: ${msg}`);
        }
      }
      offset += chunk.length;
    }

    return { sentCount, invalidDeviceIds, failedMessages };
  }
}
