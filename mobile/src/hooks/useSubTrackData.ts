import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { CATEGORY_MAP, SERVICE_CATALOG } from '@/constants/catalog';
import { ApiError } from '@/services/apiClient';
import {
  AnalyticsOverviewResponse,
  AnalyticsTrendsResponse,
  CalendarEventItem,
  CalendarProjectionResponse,
  aiApi,
  analyticsApi,
  authApi,
  billingApi,
  budgetApi,
  calendarApi,
  categoriesApi,
  notificationsApi,
  subscriptionsApi,
  usersApi,
} from '@/services/subtrackApi';
import { CreateSubscriptionInput, useAppStore } from '@/store/appStore';
import {
  BudgetConfig,
  PaymentStatus,
  Subscription,
  SubscriptionStatus,
  UserProfile,
} from '@/types/subscription';
import {
  computeDashboardSummary,
  computeMonthlyTrend,
  generateDynamicInsights,
} from '@/utils/analytics';
import { getDaysUntil, getMonthlyEquivalent, projectRecurringDatesInWindow } from '@/utils/billing';
import { roundMoney } from '@/utils/currency';

export const subtrackKeys = {
  all: ['subtrack'] as const,
  me: () => [...subtrackKeys.all, 'me'] as const,
  subscriptions: () => [...subtrackKeys.all, 'subscriptions'] as const,
  subscription: (id: string) => [...subtrackKeys.subscriptions(), id] as const,
  history: (subscriptionId?: string) =>
    [...subtrackKeys.all, 'history', subscriptionId ?? 'all'] as const,
  calendar: (year: number, month: number) =>
    [...subtrackKeys.all, 'calendar', year, month] as const,
  budget: () => [...subtrackKeys.all, 'budget'] as const,
  analyticsOverview: (range: 'month' | 'quarter' | 'year') =>
    [...subtrackKeys.all, 'analytics', 'overview', range] as const,
  analyticsTrends: (months: number) =>
    [...subtrackKeys.all, 'analytics', 'trends', months] as const,
  notificationPreferences: () => [...subtrackKeys.all, 'notification-preferences'] as const,
  notificationLogs: () => [...subtrackKeys.all, 'notification-logs'] as const,
  catalog: () => [...subtrackKeys.all, 'catalog'] as const,
};

export function buildLocalCalendarProjection(
  subscriptions: Subscription[],
  year: number,
  month: number,
  timezone = 'Asia/Kolkata',
  currency = 'INR',
): CalendarProjectionResponse {
  const monthStr = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();
  const windowStart = `${year}-${monthStr}-01`;
  const windowEnd = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

  const items: CalendarEventItem[] = [];
  for (const sub of subscriptions) {
    if (sub.status !== 'active' && sub.status !== 'trial') continue;
    const cat = CATEGORY_MAP[sub.categoryId] ?? CATEGORY_MAP.other;
    const baseMeta = {
      subscriptionId: sub.id,
      serviceName: sub.serviceName,
      catalogId: sub.catalogId ?? null,
      brandColor: sub.brandColor ?? null,
      category: {
        id: cat.id,
        slug: cat.id,
        name: cat.name,
        color: cat.color,
      },
      amount: sub.amount,
      currency: sub.currency,
      billingFrequency: sub.billingFrequency.toUpperCase(),
      isTrial: sub.isTrial,
      status: sub.status.toUpperCase(),
    };

    if (sub.isTrial) {
      const trialIso = sub.trialEndDate ?? sub.nextPaymentDate;
      if (trialIso >= windowStart && trialIso <= windowEnd) {
        items.push({ ...baseMeta, date: trialIso, eventType: 'TRIAL_END' });
      }
      continue;
    }

    const dates = projectRecurringDatesInWindow(
      sub.nextPaymentDate,
      windowStart,
      windowEnd,
      sub.billingFrequency,
      sub.customInterval,
    );
    for (const date of dates) {
      items.push({ ...baseMeta, date, eventType: 'RENEWAL' });
    }
  }

  items.sort(
    (a, b) => a.date.localeCompare(b.date) || a.serviceName.localeCompare(b.serviceName),
  );

  const dayMap = new Map<string, CalendarEventItem[]>();
  for (const item of items) {
    const list = dayMap.get(item.date) ?? [];
    list.push(item);
    dayMap.set(item.date, list);
  }

  const days = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayItems]) => ({
      date,
      dailyTotal: roundMoney(
        dayItems
          .filter((i) => i.eventType === 'RENEWAL')
          .reduce((sum, i) => sum + i.amount, 0),
      ),
      count: dayItems.length,
      items: dayItems,
    }));

  return {
    year,
    month,
    windowStart,
    windowEnd,
    timezone,
    currency,
    monthExpectedTotal: roundMoney(
      items
        .filter((i) => i.eventType === 'RENEWAL')
        .reduce((sum, i) => sum + i.amount, 0),
    ),
    renewalCount: items.filter((i) => i.eventType === 'RENEWAL').length,
    trialEndingCount: items.filter((i) => i.eventType === 'TRIAL_END').length,
    days,
    items,
  };
}

export function useWorkspaceData() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const localUser = useAppStore((s) => s.user);
  const localSubscriptions = useAppStore((s) => s.subscriptions);
  const localHistory = useAppStore((s) => s.paymentHistory);
  const localBudget = useAppStore((s) => s.budget);

  const liveEnabled = isAuthenticated && !isDemoMode;

  const profileQuery = useQuery({
    queryKey: subtrackKeys.me(),
    queryFn: authApi.getMe,
    enabled: liveEnabled,
  });

  const subsQuery = useQuery({
    queryKey: subtrackKeys.subscriptions(),
    queryFn: subscriptionsApi.list,
    enabled: liveEnabled,
  });

  const historyQuery = useQuery({
    queryKey: subtrackKeys.history(),
    queryFn: () => billingApi.getHistory(),
    enabled: liveEnabled,
  });

  const budgetQuery = useQuery({
    queryKey: subtrackKeys.budget(),
    queryFn: budgetApi.get,
    enabled: liveEnabled,
  });

  if (!liveEnabled) {
    return {
      isDemoMode,
      user: localUser,
      subscriptions: localSubscriptions,
      paymentHistory: localHistory,
      budget: localBudget,
      isLoading: false,
      isError: false,
      errorMessage: null as string | null,
      isUnauthorized: false,
      refetch: async () => undefined,
    };
  }

  const err =
    subsQuery.error ?? historyQuery.error ?? profileQuery.error ?? budgetQuery.error;
  const apiErr = err instanceof ApiError ? err : null;
  const resolvedBudget: BudgetConfig = budgetQuery.data
    ? {
        monthlyLimit: budgetQuery.data.monthlyLimit,
        currency: budgetQuery.data.currency,
        warningThresholdPct: budgetQuery.data.warningThresholdPct,
        criticalThresholdPct: budgetQuery.data.criticalThresholdPct,
      }
    : localBudget;

  return {
    isDemoMode: false,
    user: profileQuery.data ?? localUser,
    subscriptions: subsQuery.data ?? [],
    paymentHistory: historyQuery.data ?? [],
    budget: resolvedBudget,
    isLoading: subsQuery.isLoading || historyQuery.isLoading,
    isError: Boolean(subsQuery.isError || historyQuery.isError),
    errorMessage: err instanceof Error ? err.message : null,
    isUnauthorized: Boolean(apiErr?.isUnauthorized),
    refetch: async () => {
      await Promise.all([
        profileQuery.refetch(),
        subsQuery.refetch(),
        historyQuery.refetch(),
        budgetQuery.refetch(),
      ]);
    },
  };
}

export function useCatalogServices() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);

  const query = useQuery({
    queryKey: subtrackKeys.catalog(),
    queryFn: categoriesApi.getCatalog,
    enabled: isAuthenticated && !isDemoMode,
    staleTime: 1000 * 60 * 30,
  });

  return query.data && query.data.length > 0 ? query.data : SERVICE_CATALOG;
}

export function useWorkspaceMutations() {
  const queryClient = useQueryClient();
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const store = useAppStore();

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: subtrackKeys.all });
  };

  const createSubscription = useMutation({
    mutationFn: async (input: CreateSubscriptionInput) => {
      if (isDemoMode) {
        return store.addSubscription(input);
      }
      const created = await subscriptionsApi.create(input);
      await invalidateAll();
      return created;
    },
  });

  const updateSubscription = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<CreateSubscriptionInput>;
    }) => {
      if (isDemoMode) {
        store.updateSubscription(id, patch);
        return;
      }
      await subscriptionsApi.update(id, patch);
      await invalidateAll();
    },
  });

  const setSubscriptionStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: SubscriptionStatus }) => {
      if (isDemoMode) {
        store.setSubscriptionStatus(id, status);
        return;
      }
      await subscriptionsApi.update(id, { status });
      await invalidateAll();
    },
  });

  const convertTrial = useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode) {
        store.convertTrialToPaid(id);
        return;
      }
      await subscriptionsApi.convertTrial(id);
      await invalidateAll();
    },
  });

  const deleteSubscription = useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode) {
        store.deleteSubscription(id);
        return;
      }
      await subscriptionsApi.remove(id);
      await invalidateAll();
    },
  });

  const markPayment = useMutation({
    mutationFn: async ({
      subscriptionId,
      status,
      paidDate,
      notes,
    }: {
      subscriptionId: string;
      status: PaymentStatus;
      paidDate?: string;
      notes?: string;
    }) => {
      if (isDemoMode) {
        const res = store.markPayment(subscriptionId, status, paidDate, notes);
        if (!res.ok) {
          throw new Error(res.reason ?? 'Duplicate payment prevented');
        }
        return res;
      }
      const res = await billingApi.markPaid(subscriptionId, { status, paidDate, notes });
      await invalidateAll();
      return { ok: true, ...res };
    },
  });

  const updateProfile = useMutation({
    mutationFn: async (patch: Partial<UserProfile>) => {
      if (isDemoMode) {
        store.updateProfile(patch);
        return;
      }
      const updated = await usersApi.updateProfile(patch);
      store.setAuthenticatedUser(updated);
      await invalidateAll();
    },
  });

  const updateNotificationPreferences = useMutation({
    mutationFn: async (patch: {
      notificationsEnabled?: boolean;
      defaultReminderDays?: number[];
      timezone?: string;
    }) => {
      if (isDemoMode) {
        store.updateProfile(patch);
        return;
      }
      const updated = await notificationsApi.updatePreferences(patch);
      const currentUser = useAppStore.getState().user;
      if (currentUser) {
        store.setAuthenticatedUser({
          ...currentUser,
          notificationsEnabled: updated.notificationsEnabled,
          defaultReminderDays: updated.defaultReminderDays,
          timezone: updated.timezone,
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: subtrackKeys.me() }),
        queryClient.invalidateQueries({ queryKey: subtrackKeys.notificationPreferences() }),
      ]);
    },
  });

  const registerPushDevice = useMutation({
    mutationFn: async (payload: {
      pushToken: string;
      platform: 'ANDROID' | 'IOS' | 'WEB';
      deviceName?: string;
      timezone?: string;
    }) => {
      if (isDemoMode) return null;
      const saved = await notificationsApi.registerDevice(payload);
      await queryClient.invalidateQueries({
        queryKey: subtrackKeys.notificationPreferences(),
      });
      return saved;
    },
  });

  const removePushDevice = useMutation({
    mutationFn: async (deviceId: string) => {
      if (isDemoMode) return { deleted: true, id: deviceId };
      const res = await notificationsApi.removeDevice(deviceId);
      await queryClient.invalidateQueries({
        queryKey: subtrackKeys.notificationPreferences(),
      });
      return res;
    },
  });

  const updateBudget = useMutation({
    mutationFn: async (payload: BudgetConfig) => {
      if (isDemoMode) {
        store.updateBudget(payload);
        return null;
      }
      const saved = await budgetApi.save(payload);
      store.updateBudget({
        monthlyLimit: saved.monthlyLimit,
        currency: saved.currency,
        warningThresholdPct: saved.warningThresholdPct,
        criticalThresholdPct: saved.criticalThresholdPct,
      });
      await invalidateAll();
      return saved;
    },
  });

  const sendAiMessage = useMutation({
    mutationFn: async ({
      message,
      history,
    }: {
      message: string;
      history?: { role: 'user' | 'assistant'; text: string }[];
    }) => {
      return aiApi.chat(message, history);
    },
  });

  return {
    createSubscription,
    updateSubscription,
    setSubscriptionStatus,
    convertTrial,
    deleteSubscription,
    markPayment,
    updateProfile,
    updateNotificationPreferences,
    registerPushDevice,
    removePushDevice,
    updateBudget,
    sendAiMessage,
  };
}

export function useAnalyticsOverview(range: 'month' | 'quarter' | 'year' = 'month') {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const localUser = useAppStore((s) => s.user);
  const localSubscriptions = useAppStore((s) => s.subscriptions);
  const localHistory = useAppStore((s) => s.paymentHistory);
  const localBudget = useAppStore((s) => s.budget);

  const liveEnabled = isAuthenticated && !isDemoMode;

  const query = useQuery({
    queryKey: subtrackKeys.analyticsOverview(range),
    queryFn: () => analyticsApi.getOverview(range),
    enabled: liveEnabled,
  });

  const localOverview = useMemo<AnalyticsOverviewResponse>(() => {
    const currency = localUser?.preferredCurrency ?? 'INR';
    const summary = computeDashboardSummary(localSubscriptions, localBudget);
    const multiplier = range === 'year' ? 12 : range === 'quarter' ? 3 : 1;
    const paidRecords = localHistory.filter((p) => p.status === 'paid');
    const recordedPaidTotal = roundMoney(paidRecords.reduce((sum, p) => sum + p.amount, 0));

    const topSubscriptions = localSubscriptions
      .filter((s) => s.status === 'active' && !s.isTrial)
      .sort((a, b) => getMonthlyEquivalent(b) - getMonthlyEquivalent(a))
      .slice(0, 5)
      .map((s) => ({
        id: s.id,
        serviceName: s.serviceName,
        catalogId: s.catalogId ?? null,
        brandColor: s.brandColor ?? null,
        category: {
          id: s.categoryId,
          slug: s.categoryId,
          name: CATEGORY_MAP[s.categoryId]?.name ?? 'Other',
          color: CATEGORY_MAP[s.categoryId]?.color ?? '#64748B',
        },
        amount: s.amount,
        monthlyEquivalent: getMonthlyEquivalent(s),
        currency: s.currency,
        billingFrequency: s.billingFrequency.toUpperCase(),
        nextPaymentDate: s.nextPaymentDate,
      }));

    const trials = localSubscriptions
      .filter((s) => s.isTrial || s.status === 'trial')
      .map((s) => {
        const trialEndDate = s.trialEndDate ?? s.nextPaymentDate;
        return {
          id: s.id,
          serviceName: s.serviceName,
          amount: s.amount,
          currency: s.currency,
          trialEndDate,
          daysRemaining: getDaysUntil(trialEndDate),
        };
      })
      .sort((a, b) => a.trialEndDate.localeCompare(b.trialEndDate));

    return {
      range,
      currency,
      monthlySpending: summary.monthlySpending,
      annualProjection: summary.annualProjection,
      periodEstimate: roundMoney(summary.monthlySpending * multiplier),
      activeCount: summary.activeCount,
      trialCount: summary.trialCount,
      pausedCount: summary.pausedCount,
      cancelledCount: localSubscriptions.filter((s) => s.status === 'cancelled').length,
      recordedPaidTotal,
      confirmedPaymentsCount: paidRecords.length,
      budget: {
        monthlyLimit: localBudget.monthlyLimit,
        currency: localBudget.currency,
        warningThresholdPct: localBudget.warningThresholdPct,
        criticalThresholdPct: localBudget.criticalThresholdPct,
        monthlySpending: summary.monthlySpending,
        utilizationPct: summary.budgetUtilizationPct,
        remaining: summary.budgetRemaining,
        status: summary.budgetStatus,
      },
      categoryBreakdown: summary.categoryBreakdown.map((c) => ({
        categoryId: c.categoryId,
        slug: c.categoryId,
        name: c.name,
        color: c.color,
        monthlyTotal: c.monthlyTotal,
        annualTotal: c.annualTotal,
        percentage: c.percentage,
        count: c.count,
      })),
      topSubscriptions,
      trials,
      insights: generateDynamicInsights(localSubscriptions, summary, currency),
    };
  }, [localUser?.preferredCurrency, localSubscriptions, localHistory, localBudget, range]);

  if (!liveEnabled) {
    return {
      data: localOverview,
      isLoading: false,
      isError: false,
      errorMessage: null as string | null,
      refetch: async () => undefined,
    };
  }

  return {
    data: query.data ?? localOverview,
    isLoading: query.isLoading,
    isError: query.isError,
    errorMessage: query.error instanceof Error ? query.error.message : null,
    refetch: async () => {
      await query.refetch();
    },
  };
}

export function useAnalyticsTrends(months = 6) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const localUser = useAppStore((s) => s.user);
  const localSubscriptions = useAppStore((s) => s.subscriptions);
  const localHistory = useAppStore((s) => s.paymentHistory);

  const liveEnabled = isAuthenticated && !isDemoMode;

  const query = useQuery({
    queryKey: subtrackKeys.analyticsTrends(months),
    queryFn: () => analyticsApi.getTrends(months),
    enabled: liveEnabled,
  });

  const localTrend = useMemo<AnalyticsTrendsResponse>(() => {
    const points = computeMonthlyTrend(localSubscriptions, localHistory, months).map((p) => ({
      ...p,
      recordedAmount: p.isProjected ? 0 : p.amount,
      isProjected: Boolean(p.isProjected),
    }));
    const baseline = roundMoney(
      localSubscriptions
        .filter((s) => s.status === 'active' && !s.isTrial)
        .reduce((sum, s) => sum + getMonthlyEquivalent(s), 0),
    );
    return {
      currency: localUser?.preferredCurrency ?? 'INR',
      months,
      baselineMonthlySpending: baseline,
      points,
    };
  }, [localSubscriptions, localHistory, months, localUser?.preferredCurrency]);

  if (!liveEnabled) {
    return {
      data: localTrend,
      isLoading: false,
      isError: false,
      refetch: async () => undefined,
    };
  }

  return {
    data: query.data ?? localTrend,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: async () => {
      await query.refetch();
    },
  };
}

export function useCalendarMonth(year: number, month: number) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const localUser = useAppStore((s) => s.user);
  const localSubscriptions = useAppStore((s) => s.subscriptions);

  const liveEnabled = isAuthenticated && !isDemoMode;

  const query = useQuery({
    queryKey: subtrackKeys.calendar(year, month),
    queryFn: () => calendarApi.getMonth(year, month),
    enabled: liveEnabled,
  });

  const fallbackProjection = useMemo(
    () =>
      buildLocalCalendarProjection(
        localSubscriptions,
        year,
        month,
        localUser?.timezone ?? 'Asia/Kolkata',
        localUser?.preferredCurrency ?? 'INR',
      ),
    [localSubscriptions, year, month, localUser?.timezone, localUser?.preferredCurrency],
  );

  if (!liveEnabled) {
    return {
      data: fallbackProjection,
      isLoading: false,
      isError: false,
      errorMessage: null as string | null,
      refetch: async () => undefined,
    };
  }

  return {
    data: query.data ?? fallbackProjection,
    isLoading: query.isLoading,
    isError: query.isError,
    errorMessage: query.error instanceof Error ? query.error.message : null,
    refetch: async () => {
      await query.refetch();
    },
  };
}

export function useNotificationPreferences() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const localUser = useAppStore((s) => s.user);

  const liveEnabled = isAuthenticated && !isDemoMode;

  const prefsQuery = useQuery({
    queryKey: subtrackKeys.notificationPreferences(),
    queryFn: notificationsApi.getPreferences,
    enabled: liveEnabled,
  });

  const logsQuery = useQuery({
    queryKey: subtrackKeys.notificationLogs(),
    queryFn: notificationsApi.listLogs,
    enabled: liveEnabled,
  });

  return {
    notificationsEnabled:
      prefsQuery.data?.notificationsEnabled ?? localUser?.notificationsEnabled ?? true,
    defaultReminderDays:
      prefsQuery.data?.defaultReminderDays ?? localUser?.defaultReminderDays ?? [7, 3, 1, 0],
    timezone: prefsQuery.data?.timezone ?? localUser?.timezone ?? 'Asia/Kolkata',
    devices: prefsQuery.data?.devices ?? [],
    logs: logsQuery.data ?? [],
    isLoading: liveEnabled && prefsQuery.isLoading,
    refetch: async () => {
      if (!liveEnabled) return;
      await Promise.all([prefsQuery.refetch(), logsQuery.refetch()]);
    },
  };
}
