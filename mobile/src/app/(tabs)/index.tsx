import { router } from 'expo-router';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CreditCard,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  CategoryDonutChart,
  MonthlyTrendChart,
  MonthlyVsAnnualCard,
} from '@/components/charts/SpendingCharts';
import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { QueryStateBanner } from '@/components/ui/QueryStateBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData } from '@/hooks/useSubTrackData';
import { useAppStore } from '@/store/appStore';
import { computeDashboardSummary, computeMonthlyTrend } from '@/utils/analytics';
import { formatCurrency } from '@/utils/currency';

export default function HomeDashboardScreen() {
  const { colors } = useAppTheme();
  const {
    user,
    isDemoMode,
    subscriptions,
    paymentHistory,
    budget,
    isLoading,
    isError,
    errorMessage,
    isUnauthorized,
    refetch,
  } = useWorkspaceData();
  const loadDemoData = useAppStore((s) => s.loadDemoData);

  const currency = user?.preferredCurrency ?? 'INR';

  const summary = useMemo(
    () => computeDashboardSummary(subscriptions, budget),
    [subscriptions, budget],
  );

  const trend = useMemo(
    () => computeMonthlyTrend(subscriptions, paymentHistory, 6),
    [subscriptions, paymentHistory],
  );

  const budgetBarColor =
    summary.budgetStatus === 'exceeded'
      ? colors.danger
      : summary.budgetStatus === 'critical'
        ? colors.danger
        : summary.budgetStatus === 'warning'
          ? colors.warning
          : colors.primary;

  const quickActions = [
    {
      label: 'Add Sub',
      icon: <Plus size={18} color={colors.primary} />,
      onPress: () => router.push('/subscription/new'),
    },
    {
      label: 'Calendar',
      icon: <CalendarDays size={18} color={colors.secondary} />,
      onPress: () => router.push('/(tabs)/calendar'),
    },
    {
      label: 'Insights',
      icon: <BarChart3 size={18} color={colors.success} />,
      onPress: () => router.push('/(tabs)/insights'),
    },
    {
      label: 'Budget',
      icon: <Wallet size={18} color={colors.warning} />,
      onPress: () => router.push('/budget'),
    },
  ];

  return (
    <ScreenContainer>
      <View style={{ gap: 18, paddingTop: 10 }}>
        {/* Header Row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>
                Hello, {user?.name ?? 'there'}
              </Text>
              {isDemoMode ? <Badge label="Demo Mode" tone="primary" /> : null}
            </View>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '800',
                letterSpacing: -0.5,
                color: colors.text,
                marginTop: 2,
              }}>
              Financial Overview
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={() => router.push('/ai-assistant')}
              accessibilityLabel="Open AI Assistant"
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}>
              <Sparkles size={18} color={colors.primary} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/notifications-settings')}
              accessibilityLabel="Notification settings"
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}>
              <Bell size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {/* Hero Financial Overview Card */}
        <Card elevated padding={18}>
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, letterSpacing: 0.3 }}>
                  MONTHLY SPENDING
                </Text>
                <Text
                  style={{
                    fontSize: 32,
                    fontWeight: '800',
                    letterSpacing: -0.8,
                    color: colors.text,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(summary.monthlySpending, currency)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                  ANNUAL PROJECTION
                </Text>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: colors.primary,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(summary.annualProjection, currency)}
                </Text>
              </View>
            </View>

            {/* KPI Mini Strip */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.elevated,
                borderRadius: 12,
                padding: 12,
              }}>
              <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                  {summary.activeCount}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>Active plans</Text>
              </View>
              <View style={{ width: 1, backgroundColor: colors.border }} />
              <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.warning }}>
                  {summary.upcomingCount}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>Due in 7d</Text>
              </View>
              <View style={{ width: 1, backgroundColor: colors.border }} />
              <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.secondary }}>
                  {summary.trialCount}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>Free trials</Text>
              </View>
            </View>

            {/* Monthly Budget Progress */}
            {budget.monthlyLimit > 0 ? (
              <Pressable onPress={() => router.push('/budget')} style={{ gap: 7 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                    Monthly budget ({summary.budgetUtilizationPct}% used)
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: summary.budgetRemaining < 0 ? colors.danger : colors.text,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {summary.budgetRemaining >= 0
                      ? `${formatCurrency(summary.budgetRemaining, currency)} left`
                      : `${formatCurrency(Math.abs(summary.budgetRemaining), currency)} over`}
                  </Text>
                </View>
                <View
                  style={{
                    height: 8,
                    borderRadius: 999,
                    backgroundColor: colors.elevated,
                    overflow: 'hidden',
                  }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${Math.min(100, summary.budgetUtilizationPct)}%`,
                      borderRadius: 999,
                      backgroundColor: budgetBarColor,
                    }}
                  />
                </View>
              </Pressable>
            ) : (
              <Pressable onPress={() => router.push('/budget')}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
                  + Set a monthly subscription budget
                </Text>
              </Pressable>
            )}
          </View>
        </Card>

        {/* Quick Actions */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {quickActions.map((action) => (
            <Pressable
              key={action.label}
              onPress={action.onPress}
              style={({ pressed }) => ({
                flex: 1,
                backgroundColor: colors.card,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                paddingVertical: 12,
                alignItems: 'center',
                gap: 6,
                opacity: pressed ? 0.85 : 1,
              })}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.elevated,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {action.icon}
              </View>
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.text }}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {isError && errorMessage ? (
          <QueryStateBanner
            message={errorMessage}
            isUnauthorized={isUnauthorized}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : null}

        {isLoading ? (
          <DashboardSkeleton />
        ) : subscriptions.length === 0 ? (
          <EmptyState
            icon={<CreditCard size={26} color={colors.primary} />}
            title="No subscriptions yet"
            description="Add your recurring apps, cloud storage, gym, or free trials to start monitoring renewals and monthly spend."
            actionLabel="Add Subscription"
            onAction={() => router.push('/subscription/new')}
            secondaryLabel={__DEV__ && isDemoMode ? 'Load Demo Data' : undefined}
            onSecondaryAction={__DEV__ && isDemoMode ? loadDemoData : undefined}
          />
        ) : (
          <>
            {/* Upcoming Payments Section */}
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
                  Upcoming renewals
                </Text>
                <Pressable onPress={() => router.push('/(tabs)/calendar')}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                    View calendar
                  </Text>
                </Pressable>
              </View>

              {summary.upcomingRenewals.length === 0 ? (
                <Card padding={16}>
                  <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                    No renewals due in the next 7 days. You’re clear for the week.
                  </Text>
                </Card>
              ) : (
                <View style={{ gap: 10 }}>
                  {summary.upcomingRenewals.slice(0, 4).map((sub) => (
                    <SubscriptionCard
                      key={sub.id}
                      subscription={sub}
                      onPress={() => router.push(`/subscription/${sub.id}`)}
                    />
                  ))}
                </View>
              )}
            </View>

            {/* Dashboard Charts */}
            <MonthlyTrendChart data={trend} currency={currency} />
            <CategoryDonutChart
              items={summary.categoryBreakdown}
              monthlyTotal={summary.monthlySpending}
              currency={currency}
            />
            <MonthlyVsAnnualCard
              monthlySpending={summary.monthlySpending}
              annualProjection={summary.annualProjection}
              currency={currency}
            />
          </>
        )}
      </View>
    </ScreenContainer>
  );
}
