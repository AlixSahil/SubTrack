import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { formatDateOnly } from '../common/utils/billing.util';
import {
  computeReminderScheduledAtUtc,
  formatReadableDateInLocale,
  isValidTimeZone,
} from '../common/utils/timezone.util';
import { NotificationDeliveryStatus, SubscriptionStatus } from '../generated/prisma/client';
import { ExpoPushService } from '../notifications/expo-push.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_REMINDER_LOCAL_HOUR,
  DEFAULT_REMINDER_LOCAL_MINUTE,
  REMINDER_QUEUE_NAME,
  ReminderJobPayload,
  SEND_REMINDER_JOB,
  buildNotificationIdempotencyKey,
} from './reminders.constants';

function formatCurrencyForPush(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toFixed(2)}`;
  }
}

@Processor(REMINDER_QUEUE_NAME)
export class ReminderProcessor extends WorkerHost {
  private readonly logger = new Logger(ReminderProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly expoPushService: ExpoPushService,
  ) {
    super();
  }

  async process(job: Job<ReminderJobPayload>): Promise<{ status: string }> {
    if (job.name !== SEND_REMINDER_JOB) {
      return { status: 'ignored_job_name' };
    }

    const { subscriptionId, userId, reminderId, dueDate, daysBefore } = job.data;
    const idempotencyKey = buildNotificationIdempotencyKey(subscriptionId, dueDate, daysBefore);

    const existingLog = await this.prisma.notificationLog.findUnique({
      where: { idempotencyKey },
      select: { id: true, status: true },
    });

    if (existingLog?.status === NotificationDeliveryStatus.SENT) {
      return { status: 'already_sent' };
    }

    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: {
        user: {
          select: {
            id: true,
            notificationsEnabled: true,
            timezone: true,
          },
        },
        reminders: {
          where: { id: reminderId },
          select: { id: true, enabled: true },
        },
      },
    });

    if (!subscription || subscription.userId !== userId) {
      return { status: 'subscription_missing' };
    }

    const timezone = isValidTimeZone(subscription.user.timezone)
      ? subscription.user.timezone
      : 'UTC';
    const scheduledAt = computeReminderScheduledAtUtc(
      dueDate,
      daysBefore,
      timezone,
      DEFAULT_REMINDER_LOCAL_HOUR,
      DEFAULT_REMINDER_LOCAL_MINUTE,
    );

    const recordLog = async (
      status: NotificationDeliveryStatus,
      options?: { sentAt?: Date; errorMessage?: string | null },
    ) => {
      await this.prisma.notificationLog.upsert({
        where: { idempotencyKey },
        update: {
          status,
          scheduledAt,
          sentAt: options?.sentAt ?? null,
          errorMessage: options?.errorMessage ?? null,
        },
        create: {
          userId,
          subscriptionId,
          reminderId,
          scheduledAt,
          sentAt: options?.sentAt ?? null,
          status,
          errorMessage: options?.errorMessage ?? null,
          idempotencyKey,
        },
      });
    };

    if (
      subscription.status !== SubscriptionStatus.ACTIVE &&
      subscription.status !== SubscriptionStatus.TRIAL
    ) {
      await recordLog(NotificationDeliveryStatus.SKIPPED, {
        errorMessage: `Subscription status is ${subscription.status}`,
      });
      return { status: 'skipped_status' };
    }

    if (!subscription.user.notificationsEnabled) {
      await recordLog(NotificationDeliveryStatus.SKIPPED, {
        errorMessage: 'User notifications disabled',
      });
      return { status: 'skipped_user_disabled' };
    }

    const reminderRecord = subscription.reminders[0];
    if (!reminderRecord || !reminderRecord.enabled) {
      await recordLog(NotificationDeliveryStatus.SKIPPED, {
        errorMessage: 'Reminder disabled or removed',
      });
      return { status: 'skipped_reminder_disabled' };
    }

    const currentDueDate =
      subscription.isTrial && subscription.trialEndDate
        ? formatDateOnly(subscription.trialEndDate)
        : formatDateOnly(subscription.nextPaymentDate);

    if (currentDueDate !== dueDate) {
      await recordLog(NotificationDeliveryStatus.SKIPPED, {
        errorMessage: `Stale due date (${dueDate} != ${currentDueDate})`,
      });
      return { status: 'skipped_stale_due_date' };
    }

    const devices = await this.notificationsService.listDevices(userId);
    if (devices.length === 0) {
      await recordLog(NotificationDeliveryStatus.SKIPPED, {
        errorMessage: 'No active registered devices',
      });
      return { status: 'skipped_no_devices' };
    }

    const formattedAmount = formatCurrencyForPush(
      Number(subscription.amount),
      subscription.currency,
    );
    const formattedDate = formatReadableDateInLocale(dueDate);
    const relativeLabel =
      daysBefore === 0
        ? 'today'
        : daysBefore === 1
          ? 'tomorrow'
          : `in ${daysBefore} days`;

    const title = subscription.isTrial
      ? `Trial ends ${relativeLabel}: ${subscription.serviceName}`
      : `${subscription.serviceName} renews ${relativeLabel}`;

    const body = subscription.isTrial
      ? `Your ${subscription.serviceName} free trial ends on ${formattedDate}. Cancel beforehand to avoid the ${formattedAmount} charge.`
      : `${formattedAmount} is due on ${formattedDate} for ${subscription.serviceName}.`;

    try {
      const dispatchResult = await this.expoPushService.sendToDevices(
        devices.map((device) => ({
          deviceId: device.id,
          pushToken: device.pushToken,
        })),
        {
          title,
          body,
          data: {
            subscriptionId: subscription.id,
            dueDate,
            daysBefore,
            type: subscription.isTrial ? 'trial_ending' : 'renewal_reminder',
          },
        },
      );

      if (dispatchResult.invalidDeviceIds.length > 0) {
        await this.notificationsService.deactivateDevices(dispatchResult.invalidDeviceIds);
      }

      if (dispatchResult.sentCount > 0) {
        await recordLog(NotificationDeliveryStatus.SENT, {
          sentAt: new Date(),
          errorMessage:
            dispatchResult.failedMessages.length > 0
              ? dispatchResult.failedMessages.join('; ')
              : null,
        });
        return { status: 'sent' };
      }

      if (dispatchResult.invalidDeviceIds.length === devices.length) {
        await recordLog(NotificationDeliveryStatus.FAILED, {
          errorMessage: 'All registered push tokens were invalid or unregistered',
        });
        return { status: 'failed_invalid_tokens' };
      }

      const failureReason =
        dispatchResult.failedMessages.join('; ') || 'Expo push delivery returned no sent tickets';
      throw new Error(failureReason);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Reminder job ${idempotencyKey} failed: ${message}`);
      await recordLog(NotificationDeliveryStatus.FAILED, {
        errorMessage: message,
      });
      throw error;
    }
  }
}
