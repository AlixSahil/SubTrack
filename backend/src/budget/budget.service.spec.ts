import { BadRequestException } from '@nestjs/common';

import { PlanTier, Prisma, User } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { BudgetService, evaluateBudgetStatus } from './budget.service';

describe('BudgetService', () => {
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

  it('evaluates healthy, warning, critical, and exceeded budget thresholds accurately', () => {
    expect(evaluateBudgetStatus(1500, 3000, 70, 90, 'INR').status).toBe('healthy');
    expect(evaluateBudgetStatus(2200, 3000, 70, 90, 'INR').status).toBe('warning');
    expect(evaluateBudgetStatus(2800, 3000, 70, 90, 'INR').status).toBe('critical');
    const exceeded = evaluateBudgetStatus(3500, 3000, 70, 90, 'INR');
    expect(exceeded.status).toBe('exceeded');
    expect(exceeded.remaining).toBe(-500);
    expect(exceeded.utilizationPct).toBe(117);
  });

  it('rejects saving a budget whose critical threshold is not above warning threshold', async () => {
    const mockPrisma = {
      budget: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;

    const service = new BudgetService(mockPrisma);
    await expect(
      service.upsertBudget(user, {
        monthlyLimit: 3000,
        warningThresholdPct: 85,
        criticalThresholdPct: 80,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('upserts budget and returns computed monthly utilization', async () => {
    const mockPrisma = {
      budget: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({
          userId: user.id,
          monthlyLimit: new Prisma.Decimal('4000.00'),
          currency: 'INR',
          warningThresholdPct: 70,
          criticalThresholdPct: 90,
        }),
      },
      subscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            amount: new Prisma.Decimal('649.00'),
            billingFrequency: 'MONTHLY',
            customIntervalEvery: null,
            customIntervalUnit: null,
          },
          {
            amount: new Prisma.Decimal('12000.00'),
            billingFrequency: 'YEARLY',
            customIntervalEvery: null,
            customIntervalUnit: null,
          },
        ]),
      },
    } as unknown as PrismaService;

    const service = new BudgetService(mockPrisma);
    const result = await service.upsertBudget(user, {
      monthlyLimit: 4000,
      warningThresholdPct: 70,
      criticalThresholdPct: 90,
    });

    expect(result.monthlySpending).toBe(1649);
    expect(result.monthlyLimit).toBe(4000);
    expect(result.utilizationPct).toBe(41);
    expect(result.status).toBe('healthy');
  });
});
