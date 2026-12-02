import type { BudgetService } from '../budget/budget.service';
import {
  BillingFrequency,
  PlanTier,
  Prisma,
  SubscriptionStatus,
  User,
} from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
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

  it('computes overview KPIs, category shares, trial countdowns, and insights', async () => {
    const mockPrisma = {
      subscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'sub-1',
            serviceName: 'Netflix',
            catalogId: 'netflix',
            brandColor: '#E50914',
            amount: new Prisma.Decimal('600.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.MONTHLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            trialEndDate: null,
            category: { id: 'c-ent', slug: 'entertainment', name: 'Entertainment', color: '#6366F1' },
          },
          {
            id: 'sub-2',
            serviceName: 'Google One',
            catalogId: 'google-one',
            brandColor: '#4285F4',
            amount: new Prisma.Decimal('2400.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.YEARLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            nextPaymentDate: new Date(Date.UTC(2027, 2, 1)),
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            trialEndDate: null,
            category: { id: 'c-cloud', slug: 'cloud_storage', name: 'Cloud Storage', color: '#3B82F6' },
          },
          {
            id: 'sub-trial',
            serviceName: 'ChatGPT Plus',
            catalogId: 'chatgpt',
            brandColor: '#10A37F',
            amount: new Prisma.Decimal('1999.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.MONTHLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            nextPaymentDate: new Date(Date.UTC(2026, 11, 4)),
            status: SubscriptionStatus.TRIAL,
            isTrial: true,
            trialEndDate: new Date(Date.UTC(2026, 11, 4)),
            category: { id: 'c-ai', slug: 'ai_tools', name: 'AI Tools', color: '#8B5CF6' },
          },
        ]),
      },
      paymentHistory: {
        findMany: vi.fn().mockResolvedValue([
          { amount: new Prisma.Decimal('600.00') },
          { amount: new Prisma.Decimal('2400.00') },
        ]),
      },
    } as unknown as PrismaService;

    const mockBudgetService = {
      getBudget: vi.fn().mockResolvedValue({
        monthlyLimit: 1000,
        currency: 'INR',
        warningThresholdPct: 70,
        criticalThresholdPct: 90,
        monthlySpending: 800,
        utilizationPct: 80,
        remaining: 200,
        status: 'warning',
      }),
      getMonthlyActiveBaseline: vi.fn().mockResolvedValue(800),
    } as unknown as BudgetService;

    const service = new AnalyticsService(mockPrisma, mockBudgetService);
    const ref = new Date('2026-12-02T10:00:00Z');
    const overview = await service.getOverview(user, 'quarter', ref);

    expect(overview.monthlySpending).toBe(800);
    expect(overview.annualProjection).toBe(9600);
    expect(overview.periodEstimate).toBe(2400);
    expect(overview.activeCount).toBe(2);
    expect(overview.trialCount).toBe(1);
    expect(overview.recordedPaidTotal).toBe(3000);
    expect(overview.categoryBreakdown[0]).toMatchObject({
      slug: 'entertainment',
      monthlyTotal: 600,
      percentage: 75,
    });
    expect(overview.topSubscriptions[0].serviceName).toBe('Netflix');
    expect(overview.trials[0]).toMatchObject({
      serviceName: 'ChatGPT Plus',
      daysRemaining: 2,
    });
    expect(overview.insights.some((line) => line.includes('trial ends in 2 day'))).toBe(true);
    expect(overview.insights.some((line) => line.includes('budget alert'))).toBe(true);
  });

  it('computes monthly spending trends combining paid records and projected baseline', async () => {
    const mockPrisma = {
      paymentHistory: {
        findMany: vi.fn().mockResolvedValue([
          { amount: new Prisma.Decimal('500.00'), paidDate: new Date(Date.UTC(2026, 9, 5)) },
          { amount: new Prisma.Decimal('750.00'), paidDate: new Date(Date.UTC(2026, 10, 5)) },
        ]),
      },
    } as unknown as PrismaService;

    const mockBudgetService = {
      getMonthlyActiveBaseline: vi.fn().mockResolvedValue(900),
    } as unknown as BudgetService;

    const service = new AnalyticsService(mockPrisma, mockBudgetService);
    const trend = await service.getTrends(user, 3, new Date('2026-12-02T10:00:00Z'));

    expect(trend.points).toHaveLength(3);
    expect(trend.points[0]).toMatchObject({ monthKey: '2026-10', amount: 500, isProjected: false });
    expect(trend.points[1]).toMatchObject({ monthKey: '2026-11', amount: 750, isProjected: false });
    expect(trend.points[2]).toMatchObject({ monthKey: '2026-12', amount: 900, isProjected: true });
  });
});
