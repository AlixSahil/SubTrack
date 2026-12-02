import { Injectable } from '@nestjs/common';

import { BudgetService } from '../budget/budget.service';
import {
  calculateMonthlyEquivalent,
  formatDateOnly,
  parseDateOnly,
  roundMoney,
} from '../common/utils/billing.util';
import { getTodayInTimeZone } from '../common/utils/timezone.util';
import { PaymentStatus, SubscriptionStatus, User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AnalyticsRange = 'month' | 'quarter' | 'year';

function formatAmount(amount: number, currency: string): string {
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

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgetService: BudgetService,
  ) {}

  async getOverview(user: User, range: AnalyticsRange = 'month', referenceDate = new Date()) {
    const [subscriptions, paidAggregate, budgetSummary] = await Promise.all([
      this.prisma.subscription.findMany({
        where: { userId: user.id },
        include: { category: true },
        orderBy: { nextPaymentDate: 'asc' },
      }),
      this.prisma.paymentHistory.findMany({
        where: { userId: user.id, status: PaymentStatus.PAID },
        select: { amount: true },
      }),
      this.budgetService.getBudget(user),
    ]);

    const todayStr = getTodayInTimeZone(user.timezone, referenceDate);
    const todayMs = parseDateOnly(todayStr).getTime();

    const activePaid = subscriptions.filter(
      (s) => s.status === SubscriptionStatus.ACTIVE && !s.isTrial,
    );
    const trials = subscriptions.filter(
      (s) => s.isTrial || s.status === SubscriptionStatus.TRIAL,
    );
    const pausedCount = subscriptions.filter(
      (s) => s.status === SubscriptionStatus.PAUSED,
    ).length;
    const cancelledCount = subscriptions.filter(
      (s) => s.status === SubscriptionStatus.CANCELLED,
    ).length;

    const enrichedActive = activePaid.map((sub) => {
      const amount = Number(sub.amount);
      const monthlyEquivalent = calculateMonthlyEquivalent(
        amount,
        sub.billingFrequency,
        true,
        sub.customIntervalEvery,
        sub.customIntervalUnit,
      );
      return {
        sub,
        amount,
        monthlyEquivalent,
      };
    });

    const monthlySpending = roundMoney(
      enrichedActive.reduce((sum, item) => sum + item.monthlyEquivalent, 0),
    );
    const annualProjection = roundMoney(monthlySpending * 12);
    const multiplier = range === 'year' ? 12 : range === 'quarter' ? 3 : 1;
    const periodEstimate = roundMoney(monthlySpending * multiplier);

    const categoryMap = new Map<
      string,
      {
        categoryId: string;
        slug: string;
        name: string;
        color: string;
        monthlyTotal: number;
        count: number;
        subscriptionNames: string[];
      }
    >();

    for (const entry of enrichedActive) {
      const cat = entry.sub.category;
      const prev = categoryMap.get(cat.id) ?? {
        categoryId: cat.id,
        slug: cat.slug,
        name: cat.name,
        color: cat.color,
        monthlyTotal: 0,
        count: 0,
        subscriptionNames: [],
      };
      prev.monthlyTotal = roundMoney(prev.monthlyTotal + entry.monthlyEquivalent);
      prev.count += 1;
      prev.subscriptionNames.push(entry.sub.serviceName);
      categoryMap.set(cat.id, prev);
    }

    const categoryBreakdown = Array.from(categoryMap.values())
      .map((cat) => ({
        ...cat,
        annualTotal: roundMoney(cat.monthlyTotal * 12),
        percentage:
          monthlySpending > 0 ? Math.round((cat.monthlyTotal / monthlySpending) * 100) : 0,
      }))
      .sort((a, b) => b.monthlyTotal - a.monthlyTotal);

    const topSubscriptions = [...enrichedActive]
      .sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent)
      .slice(0, 5)
      .map(({ sub, amount, monthlyEquivalent }) => ({
        id: sub.id,
        serviceName: sub.serviceName,
        catalogId: sub.catalogId,
        brandColor: sub.brandColor,
        category: {
          id: sub.category.id,
          slug: sub.category.slug,
          name: sub.category.name,
          color: sub.category.color,
        },
        amount,
        monthlyEquivalent,
        currency: sub.currency,
        billingFrequency: sub.billingFrequency,
        nextPaymentDate: formatDateOnly(sub.nextPaymentDate),
      }));

    const trialItems = trials
      .map((sub) => {
        const trialEndIso = formatDateOnly(sub.trialEndDate ?? sub.nextPaymentDate);
        const daysRemaining = Math.round(
          (parseDateOnly(trialEndIso).getTime() - todayMs) / (1000 * 60 * 60 * 24),
        );
        return {
          id: sub.id,
          serviceName: sub.serviceName,
          amount: Number(sub.amount),
          currency: sub.currency,
          trialEndDate: trialEndIso,
          daysRemaining,
        };
      })
      .sort((a, b) => a.trialEndDate.localeCompare(b.trialEndDate));

    const recordedPaidTotal = roundMoney(
      paidAggregate.reduce((sum, p) => sum + Number(p.amount), 0),
    );

    const insights: string[] = [];
    if (enrichedActive.length === 0 && trials.length === 0) {
      insights.push('Add your first subscription to unlock personalized spending insights.');
    } else {
      if (categoryBreakdown.length > 0) {
        const top = categoryBreakdown[0];
        insights.push(
          `You spend ${formatAmount(top.monthlyTotal, user.preferredCurrency)}/month on ${top.name.toLowerCase()} subscriptions (${top.percentage}% of total).`,
        );
      }
      if (annualProjection > 0) {
        insights.push(
          `Your projected annual subscription cost is ${formatAmount(annualProjection, user.preferredCurrency)} across ${enrichedActive.length} active plans.`,
        );
      }
      if (topSubscriptions.length > 0) {
        const highest = topSubscriptions[0];
        insights.push(
          `Your highest monthly commitment is ${highest.serviceName} at ${formatAmount(highest.monthlyEquivalent, highest.currency)}/month.`,
        );
      }
      const expiringSoon = trialItems.find((t) => t.daysRemaining >= 0 && t.daysRemaining <= 7);
      if (expiringSoon) {
        insights.push(
          `${expiringSoon.serviceName} trial ends in ${expiringSoon.daysRemaining} day(s) — cancel or convert before ${formatAmount(expiringSoon.amount, expiringSoon.currency)} kicks in.`,
        );
      }
      if (
        budgetSummary.monthlyLimit > 0 &&
        budgetSummary.status !== 'healthy'
      ) {
        insights.push(
          `Monthly budget alert: spending has reached ${budgetSummary.utilizationPct}% of your ${formatAmount(budgetSummary.monthlyLimit, budgetSummary.currency)} limit.`,
        );
      }
    }

    return {
      range,
      currency: user.preferredCurrency,
      monthlySpending,
      annualProjection,
      periodEstimate,
      activeCount: enrichedActive.length,
      trialCount: trials.length,
      pausedCount,
      cancelledCount,
      recordedPaidTotal,
      confirmedPaymentsCount: paidAggregate.length,
      budget: budgetSummary,
      categoryBreakdown,
      topSubscriptions,
      trials: trialItems,
      insights,
    };
  }

  async getCategories(user: User) {
    const overview = await this.getOverview(user, 'month');
    return {
      currency: overview.currency,
      monthlySpending: overview.monthlySpending,
      categories: overview.categoryBreakdown,
    };
  }

  async getTrends(user: User, months = 6, referenceDate = new Date()) {
    const todayInTz = getTodayInTimeZone(user.timezone, referenceDate);
    const [curY, curM] = todayInTz.split('-').map(Number);

    const startDateAnchor = new Date(Date.UTC(curY, curM - 1 - (months - 1), 1));
    const endDateAnchor = new Date(Date.UTC(curY, curM, 0));

    const [monthlyBaseline, payments] = await Promise.all([
      this.budgetService.getMonthlyActiveBaseline(user.id),
      this.prisma.paymentHistory.findMany({
        where: {
          userId: user.id,
          status: PaymentStatus.PAID,
          paidDate: {
            gte: startDateAnchor,
            lte: endDateAnchor,
          },
        },
        select: {
          amount: true,
          paidDate: true,
        },
      }),
    ]);

    const paidByMonth = new Map<string, number>();
    for (const p of payments) {
      const monthKey = formatDateOnly(p.paidDate).slice(0, 7);
      paidByMonth.set(monthKey, roundMoney((paidByMonth.get(monthKey) ?? 0) + Number(p.amount)));
    }

    const points: {
      label: string;
      monthKey: string;
      amount: number;
      recordedAmount: number;
      isProjected: boolean;
    }[] = [];

    for (let i = months - 1; i >= 0; i--) {
      const dt = new Date(Date.UTC(curY, curM - 1 - i, 1));
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const monthKey = `${y}-${m}`;
      const label = dt.toLocaleDateString('en-IN', {
        month: 'short',
        timeZone: 'UTC',
      });
      const recordedAmount = paidByMonth.get(monthKey) ?? 0;
      const isCurrentMonth = i === 0;
      const amount =
        isCurrentMonth || recordedAmount === 0
          ? Math.max(recordedAmount, monthlyBaseline)
          : recordedAmount;

      points.push({
        label,
        monthKey,
        amount: roundMoney(amount),
        recordedAmount,
        isProjected: recordedAmount === 0 || isCurrentMonth,
      });
    }

    return {
      currency: user.preferredCurrency,
      months,
      baselineMonthlySpending: monthlyBaseline,
      points,
    };
  }
}
