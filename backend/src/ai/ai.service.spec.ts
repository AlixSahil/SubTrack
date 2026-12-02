import type { ConfigService } from '@nestjs/config';

import type { AnalyticsService } from '../analytics/analytics.service';
import type { BillingService } from '../billing/billing.service';
import type { BudgetService } from '../budget/budget.service';
import { PlanTier, User } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { AiService, type GeminiModelsClient } from './ai.service';

describe('AiService', () => {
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

  const mockOverview = {
    range: 'month',
    currency: 'INR',
    monthlySpending: 2847,
    annualProjection: 34164,
    periodEstimate: 2847,
    activeCount: 8,
    trialCount: 1,
    pausedCount: 1,
    cancelledCount: 0,
    recordedPaidTotal: 1200,
    confirmedPaymentsCount: 2,
    budget: {
      monthlyLimit: 3500,
      currency: 'INR',
      warningThresholdPct: 70,
      criticalThresholdPct: 90,
      monthlySpending: 2847,
      utilizationPct: 81,
      remaining: 653,
      status: 'warning',
    },
    categoryBreakdown: [
      {
        categoryId: 'c1',
        slug: 'ai_tools',
        name: 'AI Tools',
        color: '#8B5CF6',
        monthlyTotal: 1999,
        annualTotal: 23988,
        percentage: 70,
        count: 1,
      },
    ],
    topSubscriptions: [
      {
        id: 's1',
        serviceName: 'ChatGPT Plus',
        monthlyEquivalent: 1999,
        currency: 'INR',
      },
    ],
    trials: [
      {
        id: 's-trial',
        serviceName: 'Adobe Creative Cloud',
        amount: 1675,
        currency: 'INR',
        trialEndDate: '2026-12-08',
        daysRemaining: 6,
      },
    ],
    insights: [],
  };

  it('runs Gemini function calling loop scoped strictly to authenticated user and returns final reply', async () => {
    const generateContent = vi
      .fn()
      .mockResolvedValueOnce({
        functionCalls: [{ id: 'fc-1', name: 'get_spending_summary', args: {} }],
      })
      .mockResolvedValueOnce({
        text: 'Your SubTrack monthly spending is ₹2,847/month (₹34,164/year) across 8 active subscriptions.',
        functionCalls: [],
      });

    const mockClient: GeminiModelsClient = { generateContent };
    const service = new AiService(
      { get: (key: string) => (key === 'GEMINI_MODEL' ? 'gemini-2.5-flash' : '') } as unknown as ConfigService,
      {} as PrismaService,
      { getOverview: vi.fn().mockResolvedValue(mockOverview) } as unknown as AnalyticsService,
      { getUpcoming: vi.fn() } as unknown as BillingService,
      { getBudget: vi.fn() } as unknown as BudgetService,
      mockClient,
    );

    const res = await service.chat(user, {
      message: 'How much am I spending every month?',
    });

    expect(res.mode).toBe('gemini');
    expect(res.toolsUsed).toEqual(['get_spending_summary']);
    expect(res.reply).toContain('2,847');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('uses grounded user-scoped fallback when GEMINI_API_KEY is absent and refuses bank/usage claims', async () => {
    const service = new AiService(
      { get: () => '' } as unknown as ConfigService,
      {} as PrismaService,
      { getOverview: vi.fn().mockResolvedValue(mockOverview) } as unknown as AnalyticsService,
      { getUpcoming: vi.fn().mockResolvedValue({ count: 1, items: [] }) } as unknown as BillingService,
      { getBudget: vi.fn().mockResolvedValue(mockOverview.budget) } as unknown as BudgetService,
    );

    const spendRes = await service.chat(user, { message: 'What is my monthly budget status?' });
    expect(spendRes.mode).toBe('grounded_fallback');
    expect(spendRes.reply).toContain('81%');

    const bankRes = await service.chat(user, { message: 'Check my bank card balance' });
    expect(bankRes.reply).toContain('do not have access to bank accounts');
  });
});
