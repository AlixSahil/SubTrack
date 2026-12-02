import { apiRequest } from '@/services/apiClient';
import { CreateSubscriptionInput } from '@/store/appStore';
import {
  BillingFrequency,
  CatalogService,
  CategoryId,
  CustomIntervalUnit,
  PaymentHistoryRecord,
  PaymentStatus,
  Subscription,
  SubscriptionStatus,
  UserProfile,
} from '@/types/subscription';

interface ApiCategory {
  id: string;
  slug: string;
  name: string;
  icon: string;
  color: string;
}

interface ApiCatalogEntry {
  id: string;
  name: string;
  categorySlug: string;
  brandColor: string;
  monogram: string;
  defaultFrequency: string;
  description: string;
}

interface ApiSubscription {
  id: string;
  serviceName: string;
  catalogId?: string | null;
  brandColor?: string | null;
  categoryId: string;
  category?: ApiCategory;
  amount: number;
  currency: string;
  billingFrequency: string;
  customInterval?: { every: number; unit: string } | null;
  startDate: string;
  nextPaymentDate: string;
  status: string;
  isTrial: boolean;
  trialEndDate?: string | null;
  paymentMethodLabel?: string | null;
  notes?: string | null;
  reminders: { id: string; daysBefore: number; enabled: boolean }[];
  createdAt: string;
  updatedAt: string;
}

interface ApiPaymentRecord {
  id: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  paidDate: string;
  status: string;
  notes?: string | null;
  createdAt: string;
}

interface ApiUserResponse {
  id: string;
  name: string;
  email: string;
  preferredCurrency: string;
  timezone: string;
  planTier: 'FREE' | 'PREMIUM';
  notificationsEnabled: boolean;
  defaultReminderDays: number[];
  onboardingCompleted: boolean;
}

function toFrequencyLower(freq: string): BillingFrequency {
  const lower = freq.toLowerCase();
  if (
    lower === 'weekly' ||
    lower === 'monthly' ||
    lower === 'quarterly' ||
    lower === 'half_yearly' ||
    lower === 'yearly' ||
    lower === 'custom'
  ) {
    return lower;
  }
  return 'monthly';
}

function toStatusLower(status: string): SubscriptionStatus {
  const lower = status.toLowerCase();
  if (
    lower === 'active' ||
    lower === 'trial' ||
    lower === 'paused' ||
    lower === 'cancelled' ||
    lower === 'archived'
  ) {
    return lower;
  }
  return 'active';
}

function toCategoryId(slug?: string): CategoryId {
  const valid: CategoryId[] = [
    'entertainment',
    'music',
    'productivity',
    'cloud_storage',
    'ai_tools',
    'fitness',
    'education',
    'utilities',
    'other',
  ];
  return slug && valid.includes(slug as CategoryId) ? (slug as CategoryId) : 'other';
}

export function mapApiUserToProfile(apiUser: ApiUserResponse): UserProfile {
  return {
    id: apiUser.id,
    name: apiUser.name,
    email: apiUser.email,
    preferredCurrency: apiUser.preferredCurrency,
    timezone: apiUser.timezone,
    planTier: apiUser.planTier === 'PREMIUM' ? 'premium' : 'free',
    notificationsEnabled: apiUser.notificationsEnabled,
    defaultReminderDays: apiUser.defaultReminderDays,
    onboardingCompleted: apiUser.onboardingCompleted,
  };
}

export function mapApiSubscriptionToModel(item: ApiSubscription): Subscription {
  return {
    id: item.id,
    serviceName: item.serviceName,
    catalogId: item.catalogId ?? undefined,
    brandColor: item.brandColor ?? undefined,
    categoryId: toCategoryId(item.category?.slug),
    amount: Number(item.amount),
    currency: item.currency,
    billingFrequency: toFrequencyLower(item.billingFrequency),
    customInterval: item.customInterval
      ? {
          every: item.customInterval.every,
          unit: item.customInterval.unit.toLowerCase() as CustomIntervalUnit,
        }
      : undefined,
    startDate: item.startDate,
    nextPaymentDate: item.nextPaymentDate,
    status: toStatusLower(item.status),
    isTrial: item.isTrial,
    trialEndDate: item.trialEndDate ?? undefined,
    paymentMethodLabel: item.paymentMethodLabel ?? undefined,
    notes: item.notes ?? undefined,
    reminders: item.reminders.map((r) => ({
      daysBefore: r.daysBefore,
      enabled: r.enabled,
    })),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function mapApiPaymentToModel(item: ApiPaymentRecord): PaymentHistoryRecord {
  return {
    id: item.id,
    subscriptionId: item.subscriptionId,
    amount: Number(item.amount),
    currency: item.currency,
    paidDate: item.paidDate,
    status: item.status.toLowerCase() as PaymentStatus,
    notes: item.notes ?? undefined,
    createdAt: item.createdAt,
  };
}

export function mapInputToApiPayload(input: Partial<CreateSubscriptionInput>) {
  return {
    ...(input.serviceName !== undefined ? { serviceName: input.serviceName } : {}),
    ...(input.catalogId !== undefined ? { catalogId: input.catalogId } : {}),
    ...(input.brandColor !== undefined ? { brandColor: input.brandColor } : {}),
    ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
    ...(input.amount !== undefined ? { amount: input.amount } : {}),
    ...(input.currency !== undefined ? { currency: input.currency } : {}),
    ...(input.billingFrequency !== undefined
      ? { billingFrequency: input.billingFrequency.toUpperCase() }
      : {}),
    ...(input.customInterval !== undefined
      ? {
          customInterval: {
            every: input.customInterval.every,
            unit: input.customInterval.unit.toUpperCase(),
          },
        }
      : {}),
    ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
    ...(input.nextPaymentDate !== undefined ? { nextPaymentDate: input.nextPaymentDate } : {}),
    ...(input.status !== undefined ? { status: input.status.toUpperCase() } : {}),
    ...(input.isTrial !== undefined ? { isTrial: input.isTrial } : {}),
    ...(input.trialEndDate !== undefined ? { trialEndDate: input.trialEndDate } : {}),
    ...(input.paymentMethodLabel !== undefined
      ? { paymentMethodLabel: input.paymentMethodLabel }
      : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    ...(input.reminders !== undefined ? { reminders: input.reminders } : {}),
  };
}

export const authApi = {
  async getMe(): Promise<UserProfile> {
    const res = await apiRequest<ApiUserResponse>('/auth/me');
    return mapApiUserToProfile(res);
  },
};

export const usersApi = {
  async updateProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
    const res = await apiRequest<ApiUserResponse>('/users/profile', {
      method: 'PATCH',
      body: {
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.preferredCurrency !== undefined
          ? { preferredCurrency: patch.preferredCurrency }
          : {}),
        ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
        ...(patch.notificationsEnabled !== undefined
          ? { notificationsEnabled: patch.notificationsEnabled }
          : {}),
        ...(patch.defaultReminderDays !== undefined
          ? { defaultReminderDays: patch.defaultReminderDays }
          : {}),
        ...(patch.onboardingCompleted !== undefined
          ? { onboardingCompleted: patch.onboardingCompleted }
          : {}),
      },
    });
    return mapApiUserToProfile(res);
  },

  async deleteAccount(): Promise<{ deleted: boolean }> {
    return apiRequest<{ deleted: boolean }>('/users/account', { method: 'DELETE' });
  },
};

export const categoriesApi = {
  async getCatalog(): Promise<CatalogService[]> {
    const rows = await apiRequest<ApiCatalogEntry[]>('/categories/catalog', {
      requiresAuth: false,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      categoryId: toCategoryId(row.categorySlug),
      brandColor: row.brandColor,
      monogram: row.monogram,
      defaultFrequency: toFrequencyLower(row.defaultFrequency),
      description: row.description,
    }));
  },
};

export const subscriptionsApi = {
  async list(): Promise<Subscription[]> {
    const res = await apiRequest<{ data: ApiSubscription[] }>('/subscriptions', {
      query: { limit: 100 },
    });
    return res.data.map(mapApiSubscriptionToModel);
  },

  async get(id: string): Promise<Subscription> {
    const res = await apiRequest<ApiSubscription>(`/subscriptions/${id}`);
    return mapApiSubscriptionToModel(res);
  },

  async create(input: CreateSubscriptionInput): Promise<Subscription> {
    const res = await apiRequest<ApiSubscription>('/subscriptions', {
      method: 'POST',
      body: mapInputToApiPayload(input),
    });
    return mapApiSubscriptionToModel(res);
  },

  async update(id: string, patch: Partial<CreateSubscriptionInput>): Promise<Subscription> {
    const res = await apiRequest<ApiSubscription>(`/subscriptions/${id}`, {
      method: 'PATCH',
      body: mapInputToApiPayload(patch),
    });
    return mapApiSubscriptionToModel(res);
  },

  async convertTrial(id: string): Promise<Subscription> {
    const res = await apiRequest<ApiSubscription>(`/subscriptions/${id}/convert-trial`, {
      method: 'POST',
    });
    return mapApiSubscriptionToModel(res);
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    return apiRequest<{ deleted: boolean }>(`/subscriptions/${id}`, {
      method: 'DELETE',
    });
  },
};

export const billingApi = {
  async getHistory(subscriptionId?: string): Promise<PaymentHistoryRecord[]> {
    const res = await apiRequest<{ data: ApiPaymentRecord[] }>('/billing/history', {
      query: {
        limit: 100,
        subscriptionId,
      },
    });
    return res.data.map(mapApiPaymentToModel);
  },

  async markPaid(
    subscriptionId: string,
    payload: { status: PaymentStatus; paidDate?: string; notes?: string },
  ): Promise<{ payment: PaymentHistoryRecord; nextPaymentDate: string }> {
    const res = await apiRequest<{ payment: ApiPaymentRecord; nextPaymentDate: string }>(
      `/billing/${subscriptionId}/mark-paid`,
      {
        method: 'POST',
        body: {
          status: payload.status.toUpperCase(),
          paidDate: payload.paidDate,
          notes: payload.notes,
        },
      },
    );
    return {
      payment: mapApiPaymentToModel(res.payment),
      nextPaymentDate: res.nextPaymentDate,
    };
  },
};

export interface NotificationDeviceModel {
  id: string;
  pushToken: string;
  platform: 'ANDROID' | 'IOS' | 'WEB';
  deviceName?: string | null;
  timezone: string;
  isActive: boolean;
  updatedAt: string;
}

export interface NotificationPreferencesModel {
  notificationsEnabled: boolean;
  defaultReminderDays: number[];
  timezone: string;
  devices: NotificationDeviceModel[];
}

export interface NotificationDeliveryLogModel {
  id: string;
  subscriptionId: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
  scheduledAt: string;
  sentAt?: string | null;
  errorMessage?: string | null;
}

export interface CalendarEventItem {
  subscriptionId: string;
  serviceName: string;
  catalogId?: string | null;
  brandColor?: string | null;
  category: {
    id: string;
    slug: string;
    name: string;
    color: string;
  };
  amount: number;
  currency: string;
  billingFrequency: string;
  date: string;
  eventType: 'RENEWAL' | 'TRIAL_END';
  isTrial: boolean;
  status: string;
}

export interface CalendarDayBucket {
  date: string;
  dailyTotal: number;
  count: number;
  items: CalendarEventItem[];
}

export interface CalendarProjectionResponse {
  year: number;
  month: number;
  windowStart: string;
  windowEnd: string;
  timezone: string;
  currency: string;
  monthExpectedTotal: number;
  renewalCount: number;
  trialEndingCount: number;
  days: CalendarDayBucket[];
  items: CalendarEventItem[];
}

export const notificationsApi = {
  async registerDevice(payload: {
    pushToken: string;
    platform: 'ANDROID' | 'IOS' | 'WEB';
    deviceName?: string;
    timezone?: string;
  }): Promise<NotificationDeviceModel> {
    return apiRequest<NotificationDeviceModel>('/notifications/register-device', {
      method: 'POST',
      body: payload,
    });
  },

  async listDevices(): Promise<NotificationDeviceModel[]> {
    return apiRequest<NotificationDeviceModel[]>('/notifications/devices');
  },

  async removeDevice(id: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest<{ deleted: boolean; id: string }>(`/notifications/devices/${id}`, {
      method: 'DELETE',
    });
  },

  async getPreferences(): Promise<NotificationPreferencesModel> {
    return apiRequest<NotificationPreferencesModel>('/notifications/preferences');
  },

  async updatePreferences(patch: {
    notificationsEnabled?: boolean;
    defaultReminderDays?: number[];
    timezone?: string;
  }): Promise<NotificationPreferencesModel> {
    return apiRequest<NotificationPreferencesModel>('/notifications/preferences', {
      method: 'PATCH',
      body: patch,
    });
  },

  async listLogs(): Promise<NotificationDeliveryLogModel[]> {
    return apiRequest<NotificationDeliveryLogModel[]>('/notifications/logs');
  },
};

export const calendarApi = {
  async getMonth(year: number, month: number): Promise<CalendarProjectionResponse> {
    return apiRequest<CalendarProjectionResponse>('/calendar', {
      query: { year, month },
    });
  },
};

export interface BudgetStatusResponse {
  monthlyLimit: number;
  currency: string;
  warningThresholdPct: number;
  criticalThresholdPct: number;
  monthlySpending: number;
  utilizationPct: number;
  remaining: number;
  status: 'healthy' | 'warning' | 'critical' | 'exceeded';
}

export interface AnalyticsOverviewResponse {
  range: 'month' | 'quarter' | 'year';
  currency: string;
  monthlySpending: number;
  annualProjection: number;
  periodEstimate: number;
  activeCount: number;
  trialCount: number;
  pausedCount: number;
  cancelledCount: number;
  recordedPaidTotal: number;
  confirmedPaymentsCount: number;
  budget: BudgetStatusResponse;
  categoryBreakdown: {
    categoryId: string;
    slug: string;
    name: string;
    color: string;
    monthlyTotal: number;
    annualTotal: number;
    percentage: number;
    count: number;
  }[];
  topSubscriptions: {
    id: string;
    serviceName: string;
    catalogId?: string | null;
    brandColor?: string | null;
    category: {
      id: string;
      slug: string;
      name: string;
      color: string;
    };
    amount: number;
    monthlyEquivalent: number;
    currency: string;
    billingFrequency: string;
    nextPaymentDate: string;
  }[];
  trials: {
    id: string;
    serviceName: string;
    amount: number;
    currency: string;
    trialEndDate: string;
    daysRemaining: number;
  }[];
  insights: string[];
}

export interface AnalyticsTrendsResponse {
  currency: string;
  months: number;
  baselineMonthlySpending: number;
  points: {
    label: string;
    monthKey: string;
    amount: number;
    recordedAmount: number;
    isProjected: boolean;
  }[];
}

export interface AiChatResponse {
  reply: string;
  mode: 'gemini' | 'grounded_fallback';
  model: string;
  toolsUsed: string[];
  disclaimer: string;
}

export const budgetApi = {
  async get(): Promise<BudgetStatusResponse> {
    return apiRequest<BudgetStatusResponse>('/budget');
  },

  async save(payload: {
    monthlyLimit: number;
    currency?: string;
    warningThresholdPct?: number;
    criticalThresholdPct?: number;
  }): Promise<BudgetStatusResponse> {
    return apiRequest<BudgetStatusResponse>('/budget', {
      method: 'POST',
      body: payload,
    });
  },
};

export const analyticsApi = {
  async getOverview(range: 'month' | 'quarter' | 'year' = 'month'): Promise<AnalyticsOverviewResponse> {
    return apiRequest<AnalyticsOverviewResponse>('/analytics/overview', {
      query: { range },
    });
  },

  async getTrends(months = 6): Promise<AnalyticsTrendsResponse> {
    return apiRequest<AnalyticsTrendsResponse>('/analytics/trends', {
      query: { months },
    });
  },
};

export const exportApi = {
  async exportSubscriptionsCsv(): Promise<string> {
    return apiRequest<string>('/export/subscriptions', { responseType: 'text' });
  },

  async exportPaymentsCsv(): Promise<string> {
    return apiRequest<string>('/export/payments', { responseType: 'text' });
  },
};

export const aiApi = {
  async getStatus(): Promise<{ geminiConfigured: boolean; model: string; scope: string }> {
    return apiRequest<{ geminiConfigured: boolean; model: string; scope: string }>('/ai/status');
  },

  async chat(
    message: string,
    history?: { role: 'user' | 'assistant'; text: string }[],
  ): Promise<AiChatResponse> {
    return apiRequest<AiChatResponse>('/ai/chat', {
      method: 'POST',
      body: { message, history },
    });
  },
};
