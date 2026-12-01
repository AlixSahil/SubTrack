import { CATEGORY_MAP } from '@/constants/catalog';
import {
  BudgetConfig,
  CategoryId,
  PaymentHistoryRecord,
  Subscription,
} from '@/types/subscription';
import { getDaysUntil, getMonthlyEquivalent } from '@/utils/billing';
import { formatCurrency, roundMoney } from '@/utils/currency';

export interface CategoryBreakdownItem {
  categoryId: CategoryId;
  name: string;
  color: string;
  monthlyTotal: number;
  annualTotal: number;
  percentage: number;
  count: number;
}

export interface MonthlyTrendPoint {
  label: string;
  monthKey: string;
  amount: number;
  isProjected?: boolean;
}

export interface DashboardSummary {
  monthlySpending: number;
  annualProjection: number;
  activeCount: number;
  trialCount: number;
  pausedCount: number;
  upcomingRenewals: Subscription[];
  upcomingCount: number;
  upcoming7DaysTotal: number;
  trialsEndingSoon: Subscription[];
  categoryBreakdown: CategoryBreakdownItem[];
  budgetUtilizationPct: number;
  budgetRemaining: number;
  budgetStatus: 'healthy' | 'warning' | 'critical' | 'exceeded';
}

export function computeDashboardSummary(
  subscriptions: Subscription[],
  budget: BudgetConfig,
  referenceDate = new Date(),
): DashboardSummary {
  const activePaid = subscriptions.filter((s) => s.status === 'active' && !s.isTrial);
  const trials = subscriptions.filter((s) => s.isTrial || s.status === 'trial');
  const paused = subscriptions.filter((s) => s.status === 'paused');

  const monthlySpending = roundMoney(
    activePaid.reduce((sum, sub) => sum + getMonthlyEquivalent(sub), 0),
  );
  const annualProjection = roundMoney(monthlySpending * 12);

  const upcomingRenewals = subscriptions
    .filter((s) => s.status === 'active' || s.status === 'trial')
    .filter((s) => {
      const target = s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextPaymentDate;
      const days = getDaysUntil(target, referenceDate);
      return days >= 0 && days <= 7;
    })
    .sort((a, b) => {
      const dateA = a.isTrial && a.trialEndDate ? a.trialEndDate : a.nextPaymentDate;
      const dateB = b.isTrial && b.trialEndDate ? b.trialEndDate : b.nextPaymentDate;
      return dateA.localeCompare(dateB);
    });

  const upcoming7DaysTotal = roundMoney(
    upcomingRenewals
      .filter((s) => !s.isTrial)
      .reduce((sum, sub) => sum + sub.amount, 0),
  );

  const trialsEndingSoon = trials
    .filter((s) => {
      const target = s.trialEndDate ?? s.nextPaymentDate;
      const days = getDaysUntil(target, referenceDate);
      return days >= 0 && days <= 7;
    })
    .sort((a, b) => (a.trialEndDate ?? a.nextPaymentDate).localeCompare(b.trialEndDate ?? b.nextPaymentDate));

  const categoryMap = new Map<CategoryId, { total: number; count: number }>();
  for (const sub of activePaid) {
    const eq = getMonthlyEquivalent(sub);
    const existing = categoryMap.get(sub.categoryId) ?? { total: 0, count: 0 };
    categoryMap.set(sub.categoryId, {
      total: roundMoney(existing.total + eq),
      count: existing.count + 1,
    });
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryMap.entries())
    .map(([categoryId, data]) => {
      const meta = CATEGORY_MAP[categoryId] ?? CATEGORY_MAP.other;
      return {
        categoryId,
        name: meta.name,
        color: meta.color,
        monthlyTotal: data.total,
        annualTotal: roundMoney(data.total * 12),
        percentage: monthlySpending > 0 ? Math.round((data.total / monthlySpending) * 100) : 0,
        count: data.count,
      };
    })
    .sort((a, b) => b.monthlyTotal - a.monthlyTotal);

  const limit = budget.monthlyLimit > 0 ? budget.monthlyLimit : 1;
  const budgetUtilizationPct =
    budget.monthlyLimit > 0 ? Math.round((monthlySpending / limit) * 100) : 0;
  const budgetRemaining = roundMoney(budget.monthlyLimit - monthlySpending);

  let budgetStatus: DashboardSummary['budgetStatus'] = 'healthy';
  if (budget.monthlyLimit > 0) {
    if (budgetUtilizationPct > 100) budgetStatus = 'exceeded';
    else if (budgetUtilizationPct >= budget.criticalThresholdPct) budgetStatus = 'critical';
    else if (budgetUtilizationPct >= budget.warningThresholdPct) budgetStatus = 'warning';
  }

  return {
    monthlySpending,
    annualProjection,
    activeCount: activePaid.length,
    trialCount: trials.length,
    pausedCount: paused.length,
    upcomingRenewals,
    upcomingCount: upcomingRenewals.length,
    upcoming7DaysTotal,
    trialsEndingSoon,
    categoryBreakdown,
    budgetUtilizationPct,
    budgetRemaining,
    budgetStatus,
  };
}

export function computeMonthlyTrend(
  subscriptions: Subscription[],
  paymentHistory: PaymentHistoryRecord[],
  monthsCount = 6,
  referenceDate = new Date(),
): MonthlyTrendPoint[] {
  const activeMonthlyBaseline = roundMoney(
    subscriptions
      .filter((s) => s.status === 'active' && !s.isTrial)
      .reduce((sum, s) => sum + getMonthlyEquivalent(s), 0),
  );

  const points: MonthlyTrendPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const monthKey = `${year}-${month}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short' });

    const recordedSum = roundMoney(
      paymentHistory
        .filter((p) => p.status === 'paid' && p.paidDate.startsWith(monthKey))
        .reduce((sum, p) => sum + p.amount, 0),
    );

    const isCurrentMonth = i === 0;
    const amount =
      isCurrentMonth || recordedSum === 0
        ? Math.max(recordedSum, activeMonthlyBaseline)
        : recordedSum;

    points.push({
      label,
      monthKey,
      amount: roundMoney(amount),
      isProjected: recordedSum === 0 || isCurrentMonth,
    });
  }

  return points;
}

export function generateDynamicInsights(
  subscriptions: Subscription[],
  summary: DashboardSummary,
  currency: string,
): string[] {
  const insights: string[] = [];

  if (summary.activeCount === 0 && summary.trialCount === 0) {
    return ['Add your first subscription to unlock personalized spending insights.'];
  }

  if (summary.categoryBreakdown.length > 0) {
    const top = summary.categoryBreakdown[0];
    insights.push(
      `You spend ${formatCurrency(top.monthlyTotal, currency)}/month on ${top.name.toLowerCase()} subscriptions (${top.percentage}% of total).`,
    );
  }

  if (summary.annualProjection > 0) {
    insights.push(
      `Your annual subscription expenditure is projected at ${formatCurrency(summary.annualProjection, currency)} based on current active plans.`,
    );
  }

  const mostExpensive = subscriptions
    .filter((s) => s.status === 'active' && !s.isTrial)
    .sort((a, b) => getMonthlyEquivalent(b) - getMonthlyEquivalent(a))[0];

  if (mostExpensive) {
    const monthlyEq = getMonthlyEquivalent(mostExpensive);
    insights.push(
      `Your highest monthly commitment is ${mostExpensive.serviceName} at ${formatCurrency(monthlyEq, currency)}/month.`,
    );
  }

  if (summary.trialsEndingSoon.length > 0) {
    const nextTrial = summary.trialsEndingSoon[0];
    insights.push(
      `${nextTrial.serviceName} trial ends soon — cancel or confirm before ${formatCurrency(nextTrial.amount, currency)} kicks in.`,
    );
  }

  return insights;
}
