import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import {
  BillingFrequency,
  PlanTier,
  Prisma,
  SubscriptionStatus,
  User,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsService', () => {
  const userA: User = {
    id: 'user-a-uuid',
    supabaseUserId: 'supa-a',
    name: 'User A',
    email: 'a@example.com',
    preferredCurrency: 'INR',
    timezone: 'Asia/Kolkata',
    planTier: PlanTier.FREE,
    notificationsEnabled: true,
    defaultReminderDays: [7, 3, 1, 0],
    onboardingCompleted: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function createMockPrisma() {
    const mockTx = {
      subscription: {
        create: vi.fn(),
        update: vi.fn(),
      },
      reminder: {
        deleteMany: vi.fn(),
      },
    };

    const prisma = {
      category: {
        findFirst: vi.fn().mockResolvedValue({ id: 'cat-ent-uuid' }),
      },
      subscription: {
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        update: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    return { prisma: prisma as unknown as PrismaService, raw: prisma, mockTx };
  }

  it('scopes single-item queries strictly to authenticated user and returns 404 otherwise', async () => {
    const { prisma, raw } = createMockPrisma();
    raw.subscription.findFirst.mockResolvedValueOnce(null);

    const service = new SubscriptionsService(prisma);
    await expect(service.findOne(userA, 'sub-owned-by-user-b')).rejects.toThrow(
      NotFoundException,
    );
    expect(raw.subscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-owned-by-user-b', userId: userA.id },
      }),
    );
  });

  it('enforces Free tier limit of 10 active paid subscriptions', async () => {
    const { prisma, raw } = createMockPrisma();
    raw.subscription.count.mockResolvedValueOnce(10);

    const service = new SubscriptionsService(prisma);
    await expect(
      service.create(userA, {
        serviceName: 'Spotify',
        categoryId: 'entertainment',
        amount: 119,
        currency: 'INR',
        billingFrequency: BillingFrequency.MONTHLY,
        startDate: '2026-12-01',
        nextPaymentDate: '2027-01-01',
        isTrial: false,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects impossible calendar dates such as February 30', async () => {
    const { prisma } = createMockPrisma();
    const service = new SubscriptionsService(prisma);

    await expect(
      service.create(userA, {
        serviceName: 'Netflix',
        categoryId: 'entertainment',
        amount: 649,
        currency: 'INR',
        billingFrequency: BillingFrequency.MONTHLY,
        startDate: '2026-02-30',
        nextPaymentDate: '2026-03-30',
        isTrial: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('converts a trial subscription into an active paid cycle explicitly', async () => {
    const { prisma, raw } = createMockPrisma();
    raw.subscription.findFirst.mockResolvedValueOnce({
      id: 'sub-trial-1',
      userId: userA.id,
      billingFrequency: BillingFrequency.MONTHLY,
      customIntervalEvery: null,
      customIntervalUnit: null,
      isTrial: true,
      trialEndDate: new Date(Date.UTC(2026, 11, 15)),
      status: SubscriptionStatus.TRIAL,
    });
    raw.subscription.count.mockResolvedValueOnce(1);
    raw.subscription.update.mockResolvedValueOnce({
      id: 'sub-trial-1',
      userId: userA.id,
      serviceName: 'ChatGPT Plus',
      catalogId: 'chatgpt',
      brandColor: '#10A37F',
      categoryId: 'cat-ent-uuid',
      category: {
        id: 'cat-ent-uuid',
        slug: 'ai_tools',
        name: 'AI Tools',
        icon: 'Sparkles',
        color: '#8B5CF6',
      },
      amount: new Prisma.Decimal('1999.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      customIntervalEvery: null,
      customIntervalUnit: null,
      startDate: new Date(Date.UTC(2026, 11, 15)),
      nextPaymentDate: new Date(Date.UTC(2027, 0, 15)),
      status: SubscriptionStatus.ACTIVE,
      isTrial: false,
      trialEndDate: new Date(Date.UTC(2026, 11, 15)),
      paymentMethodLabel: null,
      notes: null,
      reminders: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const service = new SubscriptionsService(prisma);
    const result = await service.convertTrialToPaid(userA, 'sub-trial-1');

    expect(result.isTrial).toBe(false);
    expect(result.status).toBe(SubscriptionStatus.ACTIVE);
    expect(result.nextPaymentDate).toBe('2027-01-15');
    expect(result.monthlyEquivalent).toBe(1999);
  });
});
