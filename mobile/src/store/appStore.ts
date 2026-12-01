import { create } from 'zustand';

import { ThemeMode } from '@/constants/theme';
import {
  createDemoPaymentHistory,
  createDemoSubscriptions,
  createDemoUserProfile,
  DEMO_BUDGET,
} from '@/features/demo/demoData';
import { prefsStorage, secureStorage } from '@/services/storage';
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
  enterDemoMode: () => void;
  loadDemoData: () => void;
  clearDemoData: () => void;
  signInWithEmail: (email: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string) => Promise<void>;
  signInWithProvider: (provider: 'google' | 'apple') => Promise<void>;
  verifyPendingEmail: () => void;
  completeOnboarding: (payload: {
    name: string;
    preferredCurrency: string;
    timezone: string;
    defaultReminderDays: number[];
    monthlyBudget?: number;
    notificationsEnabled: boolean;
  }) => void;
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

function makeEmptyProfile(name: string, email: string): UserProfile {
  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  return {
    id: `local-${Date.now()}`,
    name,
    email,
    preferredCurrency: 'INR',
    timezone: detectedTz,
    planTier: 'free',
    notificationsEnabled: false,
    defaultReminderDays: [7, 3, 1, 0],
    onboardingCompleted: false,
  };
}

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

  signInWithEmail: async (email) => {
    await secureStorage.saveSessionToken('phase1-dev-session');
    const cleanName = email.split('@')[0]?.replace(/[._-]/g, ' ') || 'SubTrack User';
    const capitalized = cleanName.replace(/\b\w/g, (c) => c.toUpperCase());
    set({
      isAuthenticated: true,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user: {
        ...makeEmptyProfile(capitalized, email),
        onboardingCompleted: true,
      },
      subscriptions: [],
      paymentHistory: [],
      budget: DEFAULT_BUDGET,
    });
  },

  signUpWithEmail: async (name, email) => {
    await secureStorage.saveSessionToken('phase1-pending-verification');
    set({
      isAuthenticated: false,
      isDemoMode: false,
      pendingVerificationEmail: email,
      user: makeEmptyProfile(name, email),
      subscriptions: [],
      paymentHistory: [],
      budget: DEFAULT_BUDGET,
    });
  },

  signInWithProvider: async (provider) => {
    await secureStorage.saveSessionToken(`phase1-${provider}-session`);
    const label = provider === 'google' ? 'Google User' : 'Apple User';
    set({
      isAuthenticated: true,
      isDemoMode: false,
      pendingVerificationEmail: null,
      user: makeEmptyProfile(label, `${provider}.user@subtrack.app`),
      subscriptions: [],
      paymentHistory: [],
      budget: DEFAULT_BUDGET,
    });
  },

  verifyPendingEmail: () => {
    set((state) => ({
      isAuthenticated: true,
      pendingVerificationEmail: null,
      user: state.user ?? makeEmptyProfile('New Member', 'member@subtrack.app'),
    }));
  },

  completeOnboarding: (payload) => {
    const { themeMode, isDemoMode } = get();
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
    void prefsStorage.save<PersistedPreferences>({
      themeMode,
      isDemoMode,
      onboardingCompleted: true,
    });
  },

  signOut: async () => {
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
