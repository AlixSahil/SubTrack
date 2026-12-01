import { router } from 'expo-router';
import { BarChart3, Lightbulb, Sparkles, TrendingUp, Wallet } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CategoryDonutChart, MonthlyTrendChart } from '@/components/charts/SpendingCharts';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ServiceAvatar } from '@/components/ui/ServiceAvatar';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';
import {
  computeDashboardSummary,
  computeMonthlyTrend,
  generateDynamicInsights,
} from '@/utils/analytics';
import { getMonthlyEquivalent } from '@/utils/billing';
import { formatCurrency, roundMoney } from '@/utils/currency';

type TimeRange = 'month' | 'quarter' | 'year';

export default function InsightsScreen() {
  const { colors } = useAppTheme();
  const user = useAppStore((s) => s.user);
  const subscriptions = useAppStore((s) => s.subscriptions);
  const paymentHistory = useAppStore((s) => s.paymentHistory);
  const budget = useAppStore((s) => s.budget);

  const [range, setRange] = useState<TimeRange>('month');
  const currency = user?.preferredCurrency ?? 'INR';

  const summary = useMemo(
    () => computeDashboardSummary(subscriptions, budget),
    [subscriptions, budget],
  );
  const trend = useMemo(
    () => computeMonthlyTrend(subscriptions, paymentHistory, range === 'year' ? 12 : range === 'quarter' ? 3 : 6),
    [subscriptions, paymentHistory, range],
  );
  const insightLines = useMemo(
    () => generateDynamicInsights(subscriptions, summary, currency),
    [subscriptions, summary, currency],
  );

  const multiplier = range === 'year' ? 12 : range === 'quarter' ? 3 : 1;
  const periodLabel = range === 'year' ? 'Annual' : range === 'quarter' ? 'Quarterly' : 'Monthly';
  const periodTotal = roundMoney(summary.monthlySpending * multiplier);

  const historicalPaidTotal = useMemo(
    () =>
      roundMoney(
        paymentHistory
          .filter((p) => p.status === 'paid')
          .reduce((sum, p) => sum + p.amount, 0),
      ),
    [paymentHistory],
  );

  const topSubscriptions = useMemo(
    () =>
      subscriptions
        .filter((s) => s.status === 'active' && !s.isTrial)
        .sort((a, b) => getMonthlyEquivalent(b) - getMonthlyEquivalent(a))
        .slice(0, 5),
    [subscriptions],
  );

  return (
    <ScreenContainer>
      <View style={{ gap: 16, paddingTop: 10 }}>
        {/* Header + Timeframe Filter */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontSize: 24, fontWeight: '800', letterSpacing: -0.5, color: colors.text }}>
                Insights
              </Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                Analytics grounded in your active plans
              </Text>
            </View>
            <Button
              label="Ask AI"
              size="sm"
              variant="secondary"
              leftIcon={<Sparkles size={15} color={colors.primary} />}
              onPress={() => router.push('/ai-assistant')}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                { key: 'month', label: 'Month' },
                { key: 'quarter', label: 'Quarter' },
                { key: 'year', label: 'Year' },
              ] as const
            ).map((opt) => {
              const active = range === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setRange(opt.key)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    alignItems: 'center',
                    backgroundColor: active ? colors.primary : colors.card,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                  }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? '#FFFFFF' : colors.textSecondary,
                    }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {subscriptions.length === 0 ? (
          <EmptyState
            icon={<BarChart3 size={26} color={colors.primary} />}
            title="No analytics available yet"
            description="Once you add subscriptions, SubTrack breaks down category spend, annual projections, and renewal peaks."
            actionLabel="Add Subscription"
            onAction={() => router.push('/subscription/new')}
          />
        ) : (
          <>
            {/* KPI Grid */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Card style={{ flex: 1 }} padding={14}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                  {periodLabel.toUpperCase()} ESTIMATE
                </Text>
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: '800',
                    color: colors.text,
                    marginTop: 4,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(periodTotal, currency)}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                  {summary.activeCount} active plans
                </Text>
              </Card>
              <Card style={{ flex: 1 }} padding={14}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                  RECORDED HISTORY
                </Text>
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: '800',
                    color: colors.text,
                    marginTop: 4,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(historicalPaidTotal, currency)}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                  {paymentHistory.filter((p) => p.status === 'paid').length} confirmed payments
                </Text>
              </Card>
            </View>

            {/* Budget Utilization Card */}
            <Card onPress={() => router.push('/budget')} padding={16}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Wallet size={17} color={colors.primary} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                    Budget utilization
                  </Text>
                </View>
                <Badge
                  label={`${summary.budgetUtilizationPct}%`}
                  tone={
                    summary.budgetStatus === 'exceeded' || summary.budgetStatus === 'critical'
                      ? 'danger'
                      : summary.budgetStatus === 'warning'
                        ? 'warning'
                        : 'success'
                  }
                />
              </View>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                {budget.monthlyLimit > 0
                  ? `${formatCurrency(summary.monthlySpending, currency)} of ${formatCurrency(budget.monthlyLimit, currency)} monthly budget`
                  : 'No monthly budget limit configured yet — tap to set one.'}
              </Text>
            </Card>

            {/* Smart Generated Insights */}
            <Card padding={16}>
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Lightbulb size={18} color={colors.warning} />
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                    Key observations
                  </Text>
                </View>
                {insightLines.map((line, idx) => (
                  <View
                    key={idx}
                    style={{
                      flexDirection: 'row',
                      gap: 10,
                      padding: 11,
                      borderRadius: 12,
                      backgroundColor: colors.elevated,
                    }}>
                    <TrendingUp size={15} color={colors.primary} style={{ marginTop: 2 }} />
                    <Text style={{ flex: 1, fontSize: 13, lineHeight: 19, color: colors.text }}>
                      {line}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>

            <MonthlyTrendChart
              data={trend.slice(-6)}
              currency={currency}
              title="Spending trend"
            />

            <CategoryDonutChart
              items={summary.categoryBreakdown}
              monthlyTotal={summary.monthlySpending}
              currency={currency}
            />

            {/* Most Expensive Subscriptions */}
            <Card padding={16}>
              <View style={{ gap: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Highest monthly commitments
                </Text>
                {topSubscriptions.map((sub) => {
                  const monthlyEq = getMonthlyEquivalent(sub);
                  return (
                    <Pressable
                      key={sub.id}
                      onPress={() => router.push(`/subscription/${sub.id}`)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <ServiceAvatar
                          name={sub.serviceName}
                          brandColor={sub.brandColor}
                          categoryId={sub.categoryId}
                          size={36}
                        />
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '600', color: colors.text, flex: 1 }}>
                          {sub.serviceName}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '700',
                          color: colors.text,
                          fontVariant: ['tabular-nums'],
                        }}>
                        {formatCurrency(monthlyEq, sub.currency)}/mo
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            {/* AI Assistant Card */}
            <Card
              onPress={() => router.push('/ai-assistant')}
              padding={16}
              style={{ backgroundColor: colors.primarySoft, borderColor: `${colors.primary}40` }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: colors.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Sparkles size={20} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                    Ask SubTrack AI
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                    Explore savings scenarios, upcoming renewals, and trial endings.
                  </Text>
                </View>
              </View>
            </Card>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}
