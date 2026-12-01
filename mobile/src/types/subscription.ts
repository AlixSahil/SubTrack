export type BillingFrequency =
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly'
  | 'custom';

export type CustomIntervalUnit = 'days' | 'weeks' | 'months' | 'years';

export type SubscriptionStatus = 'active' | 'trial' | 'paused' | 'cancelled' | 'archived';

export type RenewalIndicator =
  | 'due_today'
  | 'due_soon'
  | 'trial_ending'
  | 'active'
  | 'paused'
  | 'cancelled'
  | 'archived';

export type CategoryId =
  | 'entertainment'
  | 'music'
  | 'productivity'
  | 'cloud_storage'
  | 'ai_tools'
  | 'fitness'
  | 'education'
  | 'utilities'
  | 'other';

export interface Category {
  id: CategoryId;
  name: string;
  color: string;
  icon: string;
}

export interface CustomInterval {
  every: number;
  unit: CustomIntervalUnit;
}

export interface ReminderPreference {
  daysBefore: number;
  enabled: boolean;
}

export type PaymentStatus = 'paid' | 'skipped' | 'failed';

export interface PaymentHistoryRecord {
  id: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  paidDate: string; // YYYY-MM-DD
  status: PaymentStatus;
  notes?: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  serviceName: string;
  catalogId?: string;
  categoryId: CategoryId;
  amount: number;
  currency: string;
  billingFrequency: BillingFrequency;
  customInterval?: CustomInterval;
  startDate: string; // YYYY-MM-DD
  nextPaymentDate: string; // YYYY-MM-DD
  status: SubscriptionStatus;
  isTrial: boolean;
  trialEndDate?: string; // YYYY-MM-DD
  paymentMethodLabel?: string;
  notes?: string;
  reminders: ReminderPreference[];
  brandColor?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetConfig {
  monthlyLimit: number;
  currency: string;
  warningThresholdPct: number; // default 70
  criticalThresholdPct: number; // default 90
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  preferredCurrency: string;
  timezone: string;
  planTier: 'free' | 'premium';
  notificationsEnabled: boolean;
  defaultReminderDays: number[];
  onboardingCompleted: boolean;
}

export interface CatalogService {
  id: string;
  name: string;
  categoryId: CategoryId;
  brandColor: string;
  monogram: string;
  defaultFrequency: BillingFrequency;
  description: string;
}
