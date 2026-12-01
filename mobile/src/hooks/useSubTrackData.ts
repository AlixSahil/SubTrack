import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { SERVICE_CATALOG } from '@/constants/catalog';
import { ApiError } from '@/services/apiClient';
import {
  authApi,
  billingApi,
  categoriesApi,
  subscriptionsApi,
  usersApi,
} from '@/services/subtrackApi';
import { CreateSubscriptionInput, useAppStore } from '@/store/appStore';
import {
  PaymentStatus,
  SubscriptionStatus,
  UserProfile,
} from '@/types/subscription';

export const subtrackKeys = {
  all: ['subtrack'] as const,
  me: () => [...subtrackKeys.all, 'me'] as const,
  subscriptions: () => [...subtrackKeys.all, 'subscriptions'] as const,
  subscription: (id: string) => [...subtrackKeys.subscriptions(), id] as const,
  history: (subscriptionId?: string) =>
    [...subtrackKeys.all, 'history', subscriptionId ?? 'all'] as const,
  catalog: () => [...subtrackKeys.all, 'catalog'] as const,
};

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
      await queryClient.invalidateQueries({ queryKey: subtrackKeys.me() });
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
  };
}
