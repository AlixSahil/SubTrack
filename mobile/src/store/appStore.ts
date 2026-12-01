import { create } from 'zustand';

import { ThemeMode } from '@/constants/theme';
import {
  createDemoPaymentHistory,
  createDemoSubscriptions,
  createDemoUserProfile,
  DEMO_BUDGET,
} from '@/features/demo/demoData';
import { prefsStorage, secureStorage } from '@/services/storage';
import { authApi, usersApi } from '@/services/subtrackApi';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  signInWithOAuthProvider,
} from '@/services/supabase';
import {
  BudgetConfig,
  PaymentHistoryRecord,
  PaymentStatus,
  Subscription,
  SubscriptionStatus,
  UserProfile,
} from '@/types/subscription';
import { calculateNextRenewalDate, toDateOnlyString } from '@/utils/billing';

export interface CreateSubscriptionInput {
  serviceName: string;
  catalogId?: string;
  categoryId: Subscription['categoryId'];
  amount: number;
  currency: string;
  billingFrequency: Subscription['billingFrequency'];
  customInterval?: Subscription['customInterval'];
  startDate: string;
  nextPaymentDate: string;
  status: SubscriptionStatus;
  isTrial: boolean;
  trialEndDate?: string;
  paymentMethodLabel?: string;
  notes?: string;
  reminders: Subscription['reminders'];
  brandColor?: string;
}

interface PersistedPreferences {
  themeMode: ThemeMode;
  isDemoMode: boolean;
  onboardingCompleted: boolean;
}

interface AppState {
  hydrated: boolean;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  pendingVerificationEmail: string | null;
  themeMode: ThemeMode;
  user: UserProfile | null;
  subscriptions: Subscription[];
  paymentHistory: PaymentHistoryRecord[];
  budget: BudgetConfig;

  hydrate: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => void;
  setAuthenticatedUser: (user: UserProfile) => void;
  enterDemoMode: () => void;
  loadDemoData: () => void;
  clearDemoData: () => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{ needsVerification: boolean }>;
  signInWithProvider: (provider: 'google' | 'apple') => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  verifyPendingEmail: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  completeOnboarding: (payload: {
    name: string;
    preferredCurrency: string;
    timezone: string;
    defaultReminderDays: number[];
    monthlyBudget?: number;
    notificationsEnabled: boolean;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;

  addSubscription: (input: CreateSubscriptionInput) => Subscription;
  updateSubscription: (id: string, patch: Partial<CreateSubscriptionInput>) => void;
  setSubscriptionStatus: (id: string, status: SubscriptionStatus) => void;
  convertTrialToPaid: (id: string) => void;
  deleteSubscription: (id: string) => void;

  markPayment: (
    subscriptionId: string,
    status: PaymentStatus,
    paidDate?: string,
    notes?: string,
  ) => { ok: boolean; reason?: string };

  updateBudget: (patch: Partial<BudgetConfig>) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
}

const DEFAULT_BUDGET: BudgetConfig = {
  monthlyLimit: 5000,
  currency: 'INR',
  warningThresholdPct: 70,
  criticalThresholdPct: 90,
};

export const useAppStore = create<AppState>((set, get) => ({
  hydrated: false,
  isAuthenticated: false,
  isDemoMode: false,
  pendingVerificationEmail: null,
  themeMode: 'system',
  user: null,
  subscriptions: [],
  paymentHistory: [],
  budget: DEFAULT_BUDGET,

  hydrate: async () => {
    const prefs = await prefsStorage.load<PersistedPreferences>({
      themeMode: 'system',
      isDemoMode: false,
      onboardingCompleted: false,
    });

    if (prefs.isDemoMode) {
      set({
        hydrated: true,
        themeMode: prefs.themeMode,
        isAuthenticated: true,
        isDemoMode: true,
        user: createDemoUserProfile(),
        subscriptions: createDemoSubscriptions(),
        paymentHistory: createDemoPaymentHistory(),
        budget: DEMO_BUDGET,
      });
      return;
    }

    if (isSupabaseConfigured()) {
      try {
        const { data } = await getSupabaseClient().auth.getSession();
        if (data.session?.access_token) {
          const profile = await authApi.getMe();
          set({
            hydrated: true,
            themeMode: prefs.themeMode,
            isAuthenticated: true,
            isDemoMode: false,
            user: profile,
          });
          return;
        }
      } catch {
        // Session invalid or backend unreachable at boot; keep unauthenticated cleanly
      }
    }

    set({
      hydrated: true,
      themeMode: prefs.themeMode,
    });
  },

  setThemeMode: (mode) => {
    set({ themeMode: mode });
    const { isDemoMode, user } = get();
    void prefsStorage.save<PersistedPreferences>({
      themeMode: mode,
      isDemoMode,
      onboardingCompleted: user?.onboardingCompleted ?? false,
    });
  },

  setAuthenticatedUser: (user) => {
    set({
      isAuthenticated: true,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user,
    });
  },

  enterDemoMode: () => {
    const { themeMode } = get();
    set({
      isAuthenticated: true,
      isDemoMode: true,
      pendingVerificationEmail: null,
      user: createDemoUserProfile(),
      subscriptions: createDemoSubscriptions(),
      paymentHistory: createDemoPaymentHistory(),
      budget: DEMO_BUDGET,
    });
    void prefsStorage.save<PersistedPreferences>({
      themeMode,
      isDemoMode: true,
      onboardingCompleted: true,
    });
  },

  loadDemoData: () => {
    set({
      isDemoMode: true,
      subscriptions: createDemoSubscriptions(),
      paymentHistory: createDemoPaymentHistory(),
      budget: DEMO_BUDGET,
    });
  },

  clearDemoData: () => {
    set({
      subscriptions: [],
      paymentHistory: [],
    });
  },

  signInWithEmail: async (email, password) => {
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Supabase Auth is not configured in mobile/.env. Use Preview Demo Workspace or add EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY.',
      );
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (!data.session) throw new Error('No session returned after sign in.');

    const profile = await authApi.getMe();
    set({
      isAuthenticated: true,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user: profile,
    });
  },

  signUpWithEmail: async (name, email, password) => {
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Supabase Auth is not configured in mobile/.env. Use Preview Demo Workspace or add EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY.',
      );
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
      },
    });
    if (error) throw new Error(error.message);

    if (data.session) {
      const profile = await authApi.getMe();
      set({
        isAuthenticated: true,
        isDemoMode: false,
        pendingVerificationEmail: null,
        user: profile,
      });
      return { needsVerification: false };
    }

    set({
      isAuthenticated: false,
      isDemoMode: false,
      pendingVerificationEmail: email,
    });
    return { needsVerification: true };
  },

  signInWithProvider: async (provider) => {
    if (!isSupabaseConfigured()) {
      throw new Error(
        `Supabase ${provider === 'google' ? 'Google' : 'Apple'} sign-in requires EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env.`,
      );
    }

    const session = await signInWithOAuthProvider(provider);
    if (session?.access_token) {
      const profile = await authApi.getMe();
      set({
        isAuthenticated: true,
        isDemoMode: false,
        pendingVerificationEmail: null,
        user: profile,
      });
    }
  },

  resendVerificationEmail: async () => {
    const email = get().pendingVerificationEmail;
    if (!email) throw new Error('No pending email to verify.');
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase Auth is not configured.');
    }
    const { error } = await getSupabaseClient().auth.resend({
      type: 'signup',
      email,
    });
    if (error) throw new Error(error.message);
  },

  verifyPendingEmail: async () => {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase Auth is not configured.');
    }
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error || !data.session?.access_token) {
      throw new Error('Please click the verification link in your email before continuing.');
    }
    const profile = await authApi.getMe();
    set({
      isAuthenticated: true,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user: profile,
    });
  },

  sendPasswordReset: async (email) => {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase Auth is not configured in mobile/.env.');
    }
    const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email);
    if (error) throw new Error(error.message);
  },

  completeOnboarding: async (payload) => {
    const { themeMode, isDemoMode } = get();
    if (!isDemoMode && isSupabaseConfigured()) {
      const updated = await usersApi.updateProfile({
        name: payload.name,
        preferredCurrency: payload.preferredCurrency,
        timezone: payload.timezone,
        defaultReminderDays: payload.defaultReminderDays,
        notificationsEnabled: payload.notificationsEnabled,
        onboardingCompleted: true,
      });
      set((state) => ({
        user: updated,
        budget: {
          ...state.budget,
          monthlyLimit: payload.monthlyBudget ?? 0,
          currency: payload.preferredCurrency,
        },
      }));
    } else {
      set((state) => ({
        user: state.user
          ? {
              ...state.user,
              name: payload.name,
              preferredCurrency: payload.preferredCurrency,
              timezone: payload.timezone,
              defaultReminderDays: payload.defaultReminderDays,
              notificationsEnabled: payload.notificationsEnabled,
              onboardingCompleted: true,
            }
          : null,
        budget: {
          ...state.budget,
          monthlyLimit: payload.monthlyBudget ?? 0,
          currency: payload.preferredCurrency,
        },
      }));
    }
    void prefsStorage.save<PersistedPreferences>({
      themeMode,
      isDemoMode,
      onboardingCompleted: true,
    });
  },

  signOut: async () => {
    if (!get().isDemoMode && isSupabaseConfigured()) {
      await getSupabaseClient().auth.signOut().catch(() => undefined);
    }
    await secureStorage.clearSessionToken();
    const { themeMode } = get();
    set({
      isAuthenticated: false,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user: null,
      subscriptions: [],
      paymentHistory: [],
    });
    await prefsStorage.save<PersistedPreferences>({
      themeMode,
      isDemoMode: false,
      onboardingCompleted: false,
    });
  },

  deleteAccount: async () => {
    if (!get().isDemoMode && isSupabaseConfigured()) {
      await usersApi.deleteAccount();
      await getSupabaseClient().auth.signOut().catch(() => undefined);
    }
    await secureStorage.clearSessionToken();
    await prefsStorage.clear();
    set({
      isAuthenticated: false,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user: null,
      subscriptions: [],
      paymentHistory: [],
      budget: DEFAULT_BUDGET,
    });
  },

  addSubscription: (input) => {
    const now = new Date().toISOString();
    const newSub: Subscription = {
      ...input,
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({
      subscriptions: [newSub, ...state.subscriptions],
    }));
    return newSub;
  },

  updateSubscription: (id, patch) => {
    const now = new Date().toISOString();
    set((state) => ({
      subscriptions: state.subscriptions.map((sub) =>
        sub.id === id ? { ...sub, ...patch, updatedAt: now } : sub,
      ),
    }));
  },

  setSubscriptionStatus: (id, status) => {
    const now = new Date().toISOString();
    set((state) => ({
      subscriptions: state.subscriptions.map((sub) =>
        sub.id === id ? { ...sub, status, updatedAt: now } : sub,
      ),
    }));
  },

  convertTrialToPaid: (id) => {
    const now = new Date().toISOString();
    set((state) => ({
      subscriptions: state.subscriptions.map((sub) => {
        if (sub.id !== id) return sub;
        const baseDate = sub.trialEndDate ?? toDateOnlyString(new Date());
        return {
          ...sub,
          isTrial: false,
          status: 'active',
          startDate: baseDate,
          nextPaymentDate: calculateNextRenewalDate(
            baseDate,
            sub.billingFrequency,
            sub.customInterval,
          ),
          updatedAt: now,
        };
      }),
    }));
  },

  deleteSubscription: (id) => {
    set((state) => ({
      subscriptions: state.subscriptions.filter((sub) => sub.id !== id),
      paymentHistory: state.paymentHistory.filter((p) => p.subscriptionId !== id),
    }));
  },

  markPayment: (subscriptionId, status, paidDate, notes) => {
    const targetSub = get().subscriptions.find((s) => s.id === subscriptionId);
    if (!targetSub) {
      return { ok: false, reason: 'Subscription not found.' };
    }
    const effectiveDate = paidDate ?? targetSub.nextPaymentDate;
    const duplicate = get().paymentHistory.some(
      (record) =>
        record.subscriptionId === subscriptionId &&
        record.paidDate === effectiveDate &&
        record.status === status,
    );
    if (duplicate) {
      return { ok: false, reason: 'A payment record already exists for this renewal date.' };
    }

    const now = new Date().toISOString();
    const record: PaymentHistoryRecord = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subscriptionId,
      amount: targetSub.amount,
      currency: targetSub.currency,
      paidDate: effectiveDate,
      status,
      notes,
      createdAt: now,
    };

    const advancedNextDate =
      status === 'paid' || status === 'skipped'
        ? calculateNextRenewalDate(
            effectiveDate,
            targetSub.billingFrequency,
            targetSub.customInterval,
          )
        : targetSub.nextPaymentDate;

    set((state) => ({
      paymentHistory: [record, ...state.paymentHistory],
      subscriptions: state.subscriptions.map((sub) =>
        sub.id === subscriptionId
          ? {
              ...sub,
              nextPaymentDate: advancedNextDate,
              updatedAt: now,
            }
          : sub,
      ),
    }));

    return { ok: true };
  },

  updateBudget: (patch) => {
    set((state) => ({
      budget: { ...state.budget, ...patch },
    }));
  },

  updateProfile: (patch) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...patch } : null,
    }));
  },
}));
