import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { CATEGORY_MAP, SERVICE_CATALOG } from '@/constants/catalog';
import { ApiError } from '@/services/apiClient';
import {
  CalendarEventItem,
  CalendarProjectionResponse,
  authApi,
  billingApi,
  calendarApi,
  categoriesApi,
  notificationsApi,
  subscriptionsApi,
  usersApi,
} from '@/services/subtrackApi';
import { CreateSubscriptionInput, useAppStore } from '@/store/appStore';
import {
  PaymentStatus,
  Subscription,
  SubscriptionStatus,
  UserProfile,
} from '@/types/subscription';
import { projectRecurringDatesInWindow } from '@/utils/billing';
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
  const budget = useAppStore((s) => s.budget);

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

  if (!liveEnabled) {
    return {
      isDemoMode,
      user: localUser,
      subscriptions: localSubscriptions,
      paymentHistory: localHistory,
      budget,
      isLoading: false,
      isError: false,
      errorMessage: null as string | null,
      isUnauthorized: false,
      refetch: async () => undefined,
    };
  }

  const err = subsQuery.error ?? historyQuery.error ?? profileQuery.error;
  const apiErr = err instanceof ApiError ? err : null;

  return {
    isDemoMode: false,
    user: profileQuery.data ?? localUser,
    subscriptions: subsQuery.data ?? [],
    paymentHistory: historyQuery.data ?? [],
    budget,
    isLoading: subsQuery.isLoading || historyQuery.isLoading,
    isError: Boolean(subsQuery.isError || historyQuery.isError),
    errorMessage: err instanceof Error ? err.message : null,
    isUnauthorized: Boolean(apiErr?.isUnauthorized),
    refetch: async () => {
      await Promise.all([profileQuery.refetch(), subsQuery.refetch(), historyQuery.refetch()]);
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
