import { BadRequestException } from '@nestjs/common';

import {
  BillingFrequency,
  CustomIntervalUnit,
  PlanTier,
  Prisma,
  SubscriptionStatus,
  User,
} from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { CalendarService } from './calendar.service';

describe('CalendarService', () => {
  const user: User = {
    id: 'user-1',
    supabaseUserId: 'supa-1',
    name: 'Aarav',
    email: 'aarav@subtrack.app',
    preferredCurrency: 'INR',
    timezone: 'Asia/Kolkata',
    planTier: PlanTier.FREE,
    notificationsEnabled: true,
    defaultReminderDays: [7, 3, 1, 0],
    onboardingCompleted: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const category = {
    id: 'cat-1',
    slug: 'entertainment',
    name: 'Entertainment',
    color: '#6366F1',
  };

  it('projects weekly, monthly, quarterly, and trial events across requested month accurately', async () => {
    const mockPrisma = {
      subscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'sub-monthly',
            userId: user.id,
            serviceName: 'Netflix',
            catalogId: 'netflix',
            brandColor: '#E50914',
            category,
            amount: new Prisma.Decimal('649.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.MONTHLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 31)), // Dec 31 -> clamps cleanly in Feb 2027
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            trialEndDate: null,
          },
          {
            id: 'sub-weekly',
            userId: user.id,
            serviceName: 'Meal Box',
            catalogId: null,
            brandColor: '#10B981',
            category,
            amount: new Prisma.Decimal('500.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.WEEKLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            nextPaymentDate: new Date(Date.UTC(2027, 1, 4)), // Feb 4, 11, 18, 25
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            trialEndDate: null,
          },
          {
            id: 'sub-custom',
            userId: user.id,
            serviceName: 'Storage Pack',
            catalogId: null,
            brandColor: '#2563EB',
            category,
            amount: new Prisma.Decimal('300.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.CUSTOM,
            customIntervalEvery: 2,
            customIntervalUnit: CustomIntervalUnit.MONTHS,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 15)), // Dec 15 -> next Feb 15
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            trialEndDate: null,
          },
          {
            id: 'sub-trial',
            userId: user.id,
            serviceName: 'Figma Pro',
            catalogId: 'figma',
            brandColor: '#A259FF',
            category,
            amount: new Prisma.Decimal('1200.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.MONTHLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            nextPaymentDate: new Date(Date.UTC(2027, 1, 20)),
            status: SubscriptionStatus.TRIAL,
            isTrial: true,
            trialEndDate: new Date(Date.UTC(2027, 1, 20)),
          },
        ]),
      },
    } as unknown as PrismaService;

    const service = new CalendarService(mockPrisma);
    const feb = await service.getCalendar(user, { year: 2027, month: 2 });

    expect(feb.windowStart).toBe('2027-02-01');
    expect(feb.windowEnd).toBe('2027-02-28');
    // Weekly x4 (2000) + Storage Pack (300) + Netflix clamped to Feb 28 (649) = 2949
    expect(feb.monthExpectedTotal).toBe(2949);
    expect(feb.renewalCount).toBe(6);
    expect(feb.trialEndingCount).toBe(1);

    const feb28Bucket = feb.days.find((d) => d.date === '2027-02-28');
    expect(feb28Bucket?.items.map((i) => i.serviceName)).toEqual(['Netflix']);
    expect(feb28Bucket?.dailyTotal).toBe(649);

    const trialBucket = feb.days.find((d) => d.date === '2027-02-20');
    expect(trialBucket?.items[0].eventType).toBe('TRIAL_END');
    expect(trialBucket?.dailyTotal).toBe(0);
  });

  it('rejects malformed or oversized date windows', async () => {
    const service = new CalendarService({} as PrismaService);

    await expect(
      service.getCalendar(user, { startDate: '2026-12-01' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.getCalendar(user, { startDate: '2026-12-15', endDate: '2026-12-01' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.getCalendar(user, { startDate: '2026-01-01', endDate: '2027-06-01' }),
    ).rejects.toThrow(BadRequestException);
  });
});
