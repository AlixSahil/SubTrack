import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, Optional } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { addDaysToDateOnly, formatDateOnly } from '../common/utils/billing.util';
import {
  computeReminderScheduledAtUtc,
  getTodayInTimeZone,
  isValidTimeZone,
} from '../common/utils/timezone.util';
import { NotificationDeliveryStatus, SubscriptionStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_REMINDER_LOCAL_HOUR,
  DEFAULT_REMINDER_LOCAL_MINUTE,
  REMINDER_QUEUE_NAME,
  ReminderJobPayload,
  SEND_REMINDER_JOB,
  buildNotificationIdempotencyKey,
  buildReminderJobId,
} from './reminders.constants';

export interface ScheduledReminderPlan {
  jobId: string;
  idempotencyKey: string;
  reminderId: string;
  daysBefore: number;
  dueDate: string;
  scheduledAtUtc: Date;
  delayMs: number;
}

@Injectable()
export class ReminderSchedulerService {
  private readonly logger = new Logger(ReminderSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @InjectQueue(REMINDER_QUEUE_NAME)
    private readonly queue?: Queue<ReminderJobPayload>,
  ) {}

  /**
   * Computes future/same-day reminder plans for a subscription without touching Redis,
   * making timing logic deterministic and easy to unit test.
   */
  async buildPlansForSubscription(
    subscriptionId: string,
    referenceNow = new Date(),
  ): Promise<ScheduledReminderPlan[]> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: {
        user: {
          select: {
            id: true,
            timezone: true,
            notificationsEnabled: true,
          },
        },
        reminders: {
          where: { enabled: true },
          orderBy: { daysBefore: 'desc' },
        },
      },
    });

    if (!subscription || !subscription.user.notificationsEnabled) {
      return [];
    }

    if (
      subscription.status !== SubscriptionStatus.ACTIVE &&
      subscription.status !== SubscriptionStatus.TRIAL
    ) {
      return [];
    }

    const dueDate =
      subscription.isTrial && subscription.trialEndDate
        ? formatDateOnly(subscription.trialEndDate)
        : formatDateOnly(subscription.nextPaymentDate);

    const timezone = isValidTimeZone(subscription.user.timezone)
      ? subscription.user.timezone
      : 'UTC';
    const todayInTz = getTodayInTimeZone(timezone, referenceNow);

    const completedLogs = await this.prisma.notificationLog.findMany({
      where: {
        subscriptionId,
        status: {
          in: [NotificationDeliveryStatus.SENT, NotificationDeliveryStatus.SKIPPED],
        },
      },
      select: { idempotencyKey: true },
    });
    const completedKeys = new Set(completedLogs.map((item) => item.idempotencyKey));

    const plans: ScheduledReminderPlan[] = [];
    for (const reminder of subscription.reminders) {
      const targetDateIso = addDaysToDateOnly(dueDate, -Math.max(0, reminder.daysBefore));
      if (targetDateIso < todayInTz) {
        continue;
      }

      const idempotencyKey = buildNotificationIdempotencyKey(
        subscription.id,
        dueDate,
        reminder.daysBefore,
      );
      if (completedKeys.has(idempotencyKey)) {
        continue;
      }

      const scheduledAtUtc = computeReminderScheduledAtUtc(
        dueDate,
        reminder.daysBefore,
        timezone,
        DEFAULT_REMINDER_LOCAL_HOUR,
        DEFAULT_REMINDER_LOCAL_MINUTE,
      );

      plans.push({
        jobId: buildReminderJobId(subscription.id, dueDate, reminder.daysBefore),
        idempotencyKey,
        reminderId: reminder.id,
        daysBefore: reminder.daysBefore,
        dueDate,
        scheduledAtUtc,
        delayMs: Math.max(0, scheduledAtUtc.getTime() - referenceNow.getTime()),
      });
    }

    return plans;
  }

  /**
   * Removes any queued (delayed/waiting) BullMQ jobs for a subscription so stale reminders never fire.
   */
  async removeSubscriptionJobs(subscriptionId: string): Promise<number> {
    if (!this.queue) return 0;

    let removed = 0;
    try {
      const pendingJobs = await this.queue.getJobs([
        'delayed',
        'waiting',
        'prioritized',
      ]);
      for (const job of pendingJobs) {
        if (job.data?.subscriptionId !== subscriptionId) continue;
        try {
          await job.remove();
          removed++;
        } catch (error) {
          this.logger.warn(
            `Failed to remove reminder job ${job.id}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    } catch (error) {
      this.logger.warn(
        `Unable to inspect pending jobs for subscription ${subscriptionId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    return removed;
  }

  /**
   * Cancels stale jobs and enqueues fresh delayed reminder jobs for a subscription.
   */
  async syncForSubscription(subscriptionId: string, referenceNow = new Date()): Promise<number> {
    await this.removeSubscriptionJobs(subscriptionId);
    const plans = await this.buildPlansForSubscription(subscriptionId, referenceNow);

    if (!this.queue || plans.length === 0) {
      return plans.length;
    }

    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: { userId: true },
    });
    if (!subscription) return 0;

    for (const plan of plans) {
      try {
        const existing = await this.queue.getJob(plan.jobId);
        if (existing) {
          await existing.remove();
        }
      } catch {
        // Ignore missing/completed job cleanup failures before adding replacement job
      }

      await this.queue.add(
        SEND_REMINDER_JOB,
        {
          subscriptionId,
          userId: subscription.userId,
          reminderId: plan.reminderId,
          dueDate: plan.dueDate,
          daysBefore: plan.daysBefore,
        },
        {
          jobId: plan.jobId,
          delay: plan.delayMs,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 30_000,
          },
          removeOnComplete: 500,
          removeOnFail: 1000,
        },
      );
    }

    return plans.length;
  }

  async rescheduleAllForUser(userId: string): Promise<number> {
    const subscriptions = await this.prisma.subscription.findMany({
      where: { userId },
      select: { id: true, status: true },
    });

    let totalScheduled = 0;
    for (const sub of subscriptions) {
      if (
        sub.status === SubscriptionStatus.ACTIVE ||
        sub.status === SubscriptionStatus.TRIAL
      ) {
        totalScheduled += await this.syncForSubscription(sub.id);
      } else {
        await this.removeSubscriptionJobs(sub.id);
      }
    }

    return totalScheduled;
  }
}
