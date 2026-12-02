import {
  BillingFrequency,
  CustomInterval,
  RenewalIndicator,
  Subscription,
} from '@/types/subscription';
import { roundMoney } from '@/utils/currency';

/**
 * Formats a Date into local YYYY-MM-DD without UTC shift bugs.
 */
export function toDateOnlyString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateOnly(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysToDateString(isoDate: string, days: number): string {
  const date = parseDateOnly(isoDate);
  date.setDate(date.getDate() + days);
  return toDateOnlyString(date);
}

/**
 * Calendar-accurate month addition preserving month-end clamps (e.g. Jan 31 + 1 month -> Feb 28/29).
 */
export function addMonthsCalendar(isoDate: string, monthsToAdd: number): string {
  const source = parseDateOnly(isoDate);
  const targetYear = source.getFullYear();
  const targetMonthIndex = source.getMonth() + monthsToAdd;
  const normalizedYear = targetYear + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDaysInTargetMonth = new Date(normalizedYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(source.getDate(), maxDaysInTargetMonth);
  return toDateOnlyString(new Date(normalizedYear, normalizedMonth, clampedDay));
}

export function calculateNextRenewalDate(
  fromDate: string,
  frequency: BillingFrequency,
  customInterval?: CustomInterval,
): string {
  return advanceBillingCycles(fromDate, 1, frequency, customInterval);
}

/**
 * Advances an anchor date by `cycles` repetitions while keeping month-end day anchoring.
 */
export function advanceBillingCycles(
  anchorDate: string,
  cycles: number,
  frequency: BillingFrequency,
  customInterval?: CustomInterval,
): string {
  if (cycles === 0) return anchorDate;

  switch (frequency) {
    case 'weekly':
      return addDaysToDateString(anchorDate, cycles * 7);
    case 'monthly':
      return addMonthsCalendar(anchorDate, cycles);
    case 'quarterly':
      return addMonthsCalendar(anchorDate, cycles * 3);
    case 'half_yearly':
      return addMonthsCalendar(anchorDate, cycles * 6);
    case 'yearly':
      return addMonthsCalendar(anchorDate, cycles * 12);
    case 'custom': {
      const every = Math.max(1, customInterval?.every ?? 1);
      const unit = customInterval?.unit ?? 'months';
      if (unit === 'days') return addDaysToDateString(anchorDate, cycles * every);
      if (unit === 'weeks') return addDaysToDateString(anchorDate, cycles * every * 7);
      if (unit === 'months') return addMonthsCalendar(anchorDate, cycles * every);
      return addMonthsCalendar(anchorDate, cycles * every * 12);
    }
  }
}

export function projectRecurringDatesInWindow(
  anchorDate: string,
  windowStart: string,
  windowEnd: string,
  frequency: BillingFrequency,
  customInterval?: CustomInterval,
): string[] {
  if (windowEnd < windowStart || anchorDate > windowEnd) {
    return [];
  }

  let startCycle = 0;
  if (anchorDate < windowStart) {
    const startDaysDiff = Math.floor(
      (parseDateOnly(windowStart).getTime() - parseDateOnly(anchorDate).getTime()) /
        (1000 * 60 * 60 * 24),
    );
    if (frequency === 'weekly') {
      startCycle = Math.max(0, Math.floor(startDaysDiff / 7));
    } else if (
      frequency === 'custom' &&
      (customInterval?.unit === 'days' || customInterval?.unit === 'weeks')
    ) {
      const every = Math.max(1, customInterval.every);
      const stepDays = customInterval.unit === 'weeks' ? every * 7 : every;
      startCycle = Math.max(0, Math.floor(startDaysDiff / stepDays));
    }
  }

  const dates: string[] = [];
  const maxSteps = 500;
  for (let i = 0; i < maxSteps; i++) {
    const dateStr = advanceBillingCycles(
      anchorDate,
      startCycle + i,
      frequency,
      customInterval,
    );
    if (dateStr > windowEnd) break;
    if (dateStr >= windowStart) {
      dates.push(dateStr);
    }
  }
  return dates;
}

export function getDaysUntil(isoDate: string, referenceDate = new Date()): number {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const target = parseDateOnly(isoDate);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Calculates monthly equivalent spending in integer/2-decimal precision.
 * Excludes paused/cancelled/archived and active free trials (trials haven't converted yet).
 */
export function getMonthlyEquivalent(sub: Pick<Subscription, 'amount' | 'billingFrequency' | 'customInterval' | 'status' | 'isTrial'>): number {
  if (sub.status !== 'active' || sub.isTrial) return 0;

  switch (sub.billingFrequency) {
    case 'weekly':
      return roundMoney((sub.amount * 52) / 12);
    case 'monthly':
      return roundMoney(sub.amount);
    case 'quarterly':
      return roundMoney(sub.amount / 3);
    case 'half_yearly':
      return roundMoney(sub.amount / 6);
    case 'yearly':
      return roundMoney(sub.amount / 12);
    case 'custom': {
      const every = Math.max(1, sub.customInterval?.every ?? 1);
      const unit = sub.customInterval?.unit ?? 'months';
      if (unit === 'days') return roundMoney((sub.amount * 30.4375) / every);
      if (unit === 'weeks') return roundMoney((sub.amount * 52) / (12 * every));
      if (unit === 'months') return roundMoney(sub.amount / every);
      return roundMoney(sub.amount / (12 * every));
    }
  }
}

export function formatFrequencyLabel(
  frequency: BillingFrequency,
  customInterval?: CustomInterval,
): string {
  switch (frequency) {
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return 'Quarterly';
    case 'half_yearly':
      return 'Half-yearly';
    case 'yearly':
      return 'Yearly';
    case 'custom': {
      const every = customInterval?.every ?? 1;
      const unit = customInterval?.unit ?? 'months';
      const singular = unit.slice(0, -1);
      return `Every ${every} ${every === 1 ? singular : unit}`;
    }
  }
}

export function getRenewalIndicator(
  sub: Subscription,
  referenceDate = new Date(),
): RenewalIndicator {
  if (sub.status === 'paused') return 'paused';
  if (sub.status === 'cancelled') return 'cancelled';
  if (sub.status === 'archived') return 'archived';

  const targetDate = sub.isTrial && sub.trialEndDate ? sub.trialEndDate : sub.nextPaymentDate;
  const days = getDaysUntil(targetDate, referenceDate);

  if (sub.isTrial || sub.status === 'trial') {
    return 'trial_ending';
  }
  if (days <= 0) return 'due_today';
  if (days <= 5) return 'due_soon';
  return 'active';
}

export function formatReadableDate(isoDate: string): string {
  const date = parseDateOnly(isoDate);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  const date = parseDateOnly(isoDate);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatRelativeDays(isoDate: string, referenceDate = new Date()): string {
  const days = getDaysUntil(isoDate, referenceDate);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}
