import type { Job, Queue } from 'bullmq';

import {
  NotificationDeliveryStatus,
  Prisma,
  SubscriptionStatus,
} from '../generated/prisma/client';
import type { ExpoPushService } from '../notifications/expo-push.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { PrismaService } from '../prisma/prisma.service';
import { ReminderProcessor } from './reminder.processor';
import { ReminderSchedulerService } from './reminder-scheduler.service';
import {
  ReminderJobPayload,
  SEND_REMINDER_JOB,
  buildNotificationIdempotencyKey,
  buildReminderJobId,
} from './reminders.constants';

describe('Reminders subsystem (Scheduler + Processor)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const subId = '22222222-2222-4222-8222-222222222222';
  const reminderId = '33333333-3333-4333-8333-333333333333';

  function createMockQueue() {
    const mockJobRemove = vi.fn().mockResolvedValue(undefined);
    return {
      getJobs: vi.fn().mockResolvedValue([
        {
          id: 'old-job-1',
          data: { subscriptionId: subId },
          remove: mockJobRemove,
        },
        {
          id: 'unrelated-sub-job',
          data: { subscriptionId: 'other-sub' },
          remove: vi.fn(),
        },
      ]),
      getJob: vi.fn().mockResolvedValue(null),
      add: vi.fn().mockResolvedValue({ id: 'queued' }),
      _mockJobRemove: mockJobRemove,
    };
  }

  describe('ReminderSchedulerService', () => {
    it('schedules timezone-aware delayed jobs, removes stale pending jobs, and skips past/sent items', async () => {
      const mockQueue = createMockQueue();
      const alreadySentKey = buildNotificationIdempotencyKey(subId, '2026-12-10', 7);

      const mockPrisma = {
        subscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: subId,
            userId,
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
            trialEndDate: null,
            user: {
              id: userId,
              timezone: 'Asia/Kolkata',
              notificationsEnabled: true,
            },
            reminders: [
              { id: 'r-7', daysBefore: 7, enabled: true }, // target 2026-12-03, already SENT
              { id: 'r-3', daysBefore: 3, enabled: true }, // target 2026-12-07 09:00 IST -> 03:30Z
              { id: 'r-1', daysBefore: 1, enabled: true }, // target 2026-12-09 09:00 IST -> 03:30Z
            ],
          }),
        },
        notificationLog: {
          findMany: vi.fn().mockResolvedValue([{ idempotencyKey: alreadySentKey }]),
        },
      } as unknown as PrismaService;

      const scheduler = new ReminderSchedulerService(
        mockPrisma,
        mockQueue as unknown as Queue<ReminderJobPayload>,
      );

      // Reference time: 2026-12-05T00:00:00Z
      const now = new Date('2026-12-05T00:00:00.000Z');
      const scheduledCount = await scheduler.syncForSubscription(subId, now);

      expect(scheduledCount).toBe(2);
      expect(mockQueue._mockJobRemove).toHaveBeenCalledTimes(1);
      expect(mockQueue.add).toHaveBeenCalledTimes(2);

      const firstCall = mockQueue.add.mock.calls[0];
      expect(firstCall[0]).toBe(SEND_REMINDER_JOB);
      expect(firstCall[1]).toEqual({
        subscriptionId: subId,
        userId,
        reminderId: 'r-3',
        dueDate: '2026-12-10',
        daysBefore: 3,
      });
      // 2026-12-07T03:30:00Z - 2026-12-05T00:00:00Z = 51.5 hours
      expect(firstCall[2].jobId).toBe(buildReminderJobId(subId, '2026-12-10', 3));
      expect(firstCall[2].delay).toBe(51.5 * 60 * 60 * 1000);
      expect(firstCall[2].attempts).toBe(3);
    });

    it('cancels jobs and returns 0 when subscription is PAUSED or notifications disabled', async () => {
      const mockQueue = createMockQueue();
      const mockPrisma = {
        subscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: subId,
            userId,
            status: SubscriptionStatus.PAUSED,
            isTrial: false,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
            trialEndDate: null,
            user: {
              id: userId,
              timezone: 'Asia/Kolkata',
              notificationsEnabled: true,
            },
            reminders: [{ id: reminderId, daysBefore: 3, enabled: true }],
          }),
        },
        notificationLog: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      } as unknown as PrismaService;

      const scheduler = new ReminderSchedulerService(
        mockPrisma,
        mockQueue as unknown as Queue<ReminderJobPayload>,
      );
      const count = await scheduler.syncForSubscription(subId);

      expect(count).toBe(0);
      expect(mockQueue._mockJobRemove).toHaveBeenCalledTimes(1);
      expect(mockQueue.add).not.toHaveBeenCalled();
    });
  });

  describe('ReminderProcessor', () => {
    const baseJob = {
      name: SEND_REMINDER_JOB,
      data: {
        subscriptionId: subId,
        userId,
        reminderId,
        dueDate: '2026-12-10',
        daysBefore: 3,
      },
    } as Job<ReminderJobPayload>;

    it('skips duplicate sends cleanly when NotificationLog already has SENT', async () => {
      const mockPrisma = {
        notificationLog: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'log-1',
            status: NotificationDeliveryStatus.SENT,
          }),
          upsert: vi.fn(),
        },
        subscription: { findUnique: vi.fn() },
      } as unknown as PrismaService;

      const mockNotificationsService = {
        listDevices: vi.fn(),
        deactivateDevices: vi.fn(),
      } as unknown as NotificationsService;

      const mockExpoPushService = {
        sendToDevices: vi.fn(),
      } as unknown as ExpoPushService;

      const processor = new ReminderProcessor(
        mockPrisma,
        mockNotificationsService,
        mockExpoPushService,
      );

      const res = await processor.process(baseJob);
      expect(res.status).toBe('already_sent');
      expect(mockExpoPushService.sendToDevices).not.toHaveBeenCalled();
    });

    it('skips and records SKIPPED log when subscription was cancelled before firing', async () => {
      const mockUpsert = vi.fn().mockResolvedValue({});
      const mockPrisma = {
        notificationLog: {
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: mockUpsert,
        },
        subscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: subId,
            userId,
            serviceName: 'Netflix',
            amount: new Prisma.Decimal('649.00'),
            currency: 'INR',
            status: SubscriptionStatus.CANCELLED,
            isTrial: false,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
            trialEndDate: null,
            user: {
              id: userId,
              notificationsEnabled: true,
              timezone: 'Asia/Kolkata',
            },
            reminders: [{ id: reminderId, enabled: true }],
          }),
        },
      } as unknown as PrismaService;

      const processor = new ReminderProcessor(
        mockPrisma,
        { listDevices: vi.fn(), deactivateDevices: vi.fn() } as unknown as NotificationsService,
        { sendToDevices: vi.fn() } as unknown as ExpoPushService,
      );

      const res = await processor.process(baseJob);
      expect(res.status).toBe('skipped_status');
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            status: NotificationDeliveryStatus.SKIPPED,
          }),
        }),
      );
    });

    it('dispatches push notification, cleans up invalid DeviceNotRegistered tokens, and marks SENT', async () => {
      const mockUpsert = vi.fn().mockResolvedValue({});
      const mockDeactivate = vi.fn().mockResolvedValue(undefined);
      const mockSendToDevices = vi.fn().mockResolvedValue({
        sentCount: 1,
        invalidDeviceIds: ['dev-stale'],
        failedMessages: [],
      });

      const mockPrisma = {
        notificationLog: {
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: mockUpsert,
        },
        subscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: subId,
            userId,
            serviceName: 'ChatGPT Plus',
            amount: new Prisma.Decimal('1999.00'),
            currency: 'INR',
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
            trialEndDate: null,
            user: {
              id: userId,
              notificationsEnabled: true,
              timezone: 'Asia/Kolkata',
            },
            reminders: [{ id: reminderId, enabled: true }],
          }),
        },
      } as unknown as PrismaService;

      const processor = new ReminderProcessor(
        mockPrisma,
        {
          listDevices: vi.fn().mockResolvedValue([
            { id: 'dev-valid', pushToken: 'ExponentPushToken[valid123]' },
            { id: 'dev-stale', pushToken: 'ExponentPushToken[dead999]' },
          ]),
          deactivateDevices: mockDeactivate,
        } as unknown as NotificationsService,
        { sendToDevices: mockSendToDevices } as unknown as ExpoPushService,
      );

      const res = await processor.process(baseJob);
      expect(res.status).toBe('sent');
      expect(mockDeactivate).toHaveBeenCalledWith(['dev-stale']);
      expect(mockSendToDevices).toHaveBeenCalledWith(
        [
          { deviceId: 'dev-valid', pushToken: 'ExponentPushToken[valid123]' },
          { deviceId: 'dev-stale', pushToken: 'ExponentPushToken[dead999]' },
        ],
        expect.objectContaining({
          title: 'ChatGPT Plus renews in 3 days',
          data: expect.objectContaining({
            subscriptionId: subId,
            dueDate: '2026-12-10',
            daysBefore: 3,
          }),
        }),
      );
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            status: NotificationDeliveryStatus.SENT,
          }),
        }),
      );
    });

    it('records FAILED and rethrows on transient push error so BullMQ retries', async () => {
      const mockUpsert = vi.fn().mockResolvedValue({});
      const mockPrisma = {
        notificationLog: {
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: mockUpsert,
        },
        subscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: subId,
            userId,
            serviceName: 'Netflix',
            amount: new Prisma.Decimal('649.00'),
            currency: 'INR',
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
            trialEndDate: null,
            user: {
              id: userId,
              notificationsEnabled: true,
              timezone: 'Asia/Kolkata',
            },
            reminders: [{ id: reminderId, enabled: true }],
          }),
        },
      } as unknown as PrismaService;

      const processor = new ReminderProcessor(
        mockPrisma,
        {
          listDevices: vi
            .fn()
            .mockResolvedValue([{ id: 'dev-1', pushToken: 'ExponentPushToken[valid123]' }]),
          deactivateDevices: vi.fn(),
        } as unknown as NotificationsService,
        {
          sendToDevices: vi.fn().mockRejectedValue(new Error('Expo 503 Service Unavailable')),
        } as unknown as ExpoPushService,
      );

      await expect(processor.process(baseJob)).rejects.toThrow('Expo 503 Service Unavailable');
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            status: NotificationDeliveryStatus.FAILED,
            errorMessage: 'Expo 503 Service Unavailable',
          }),
        }),
      );
    });
  });
});
