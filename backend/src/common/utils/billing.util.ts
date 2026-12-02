export type BillingFrequencyCode =
  | 'WEEKLY'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'YEARLY'
  | 'CUSTOM';

export type CustomIntervalUnitCode = 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseDateOnly(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateOnly(isoDate: string, days: number): string {
  const dt = parseDateOnly(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateOnly(dt);
}

/**
 * Calendar-accurate month addition preserving month-end clamping (e.g. Jan 31 + 1m -> Feb 28/29).
 */
export function addMonthsCalendar(isoDate: string, monthsToAdd: number): string {
  const source = parseDateOnly(isoDate);
  const year = source.getUTCFullYear();
  const monthIdx = source.getUTCMonth() + monthsToAdd;
  const targetYear = year + Math.floor(monthIdx / 12);
  const targetMonth = ((monthIdx % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(source.getUTCDate(), maxDay);
  return formatDateOnly(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

export function calculateNextRenewalDate(
  fromDate: string,
  frequency: BillingFrequencyCode,
  customEvery?: number | null,
  customUnit?: CustomIntervalUnitCode | null,
): string {
  return advanceBillingCycles(fromDate, 1, frequency, customEvery, customUnit);
}

/**
 * Advances an anchor date by `cycles` repetitions while keeping month-end day anchoring.
 */
export function advanceBillingCycles(
  anchorDate: string,
  cycles: number,
  frequency: BillingFrequencyCode,
  customEvery?: number | null,
  customUnit?: CustomIntervalUnitCode | null,
): string {
  if (cycles === 0) return anchorDate;

  switch (frequency) {
    case 'WEEKLY':
      return addDaysToDateOnly(anchorDate, cycles * 7);
    case 'MONTHLY':
      return addMonthsCalendar(anchorDate, cycles);
    case 'QUARTERLY':
      return addMonthsCalendar(anchorDate, cycles * 3);
    case 'HALF_YEARLY':
      return addMonthsCalendar(anchorDate, cycles * 6);
    case 'YEARLY':
      return addMonthsCalendar(anchorDate, cycles * 12);
    case 'CUSTOM': {
      const every = Math.max(1, customEvery ?? 1);
      const unit = customUnit ?? 'MONTHS';
      if (unit === 'DAYS') return addDaysToDateOnly(anchorDate, cycles * every);
      if (unit === 'WEEKS') return addDaysToDateOnly(anchorDate, cycles * every * 7);
      if (unit === 'MONTHS') return addMonthsCalendar(anchorDate, cycles * every);
      return addMonthsCalendar(anchorDate, cycles * every * 12);
    }
  }
}

/**
 * Projects all recurring occurrences of an active subscription inside `[windowStart, windowEnd]`.
 */
export function projectRecurringDatesInWindow(
  anchorDate: string,
  windowStart: string,
  windowEnd: string,
  frequency: BillingFrequencyCode,
  customEvery?: number | null,
  customUnit?: CustomIntervalUnitCode | null,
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
    if (frequency === 'WEEKLY') {
      startCycle = Math.max(0, Math.floor(startDaysDiff / 7));
    } else if (frequency === 'CUSTOM' && (customUnit === 'DAYS' || customUnit === 'WEEKS')) {
      const stepDays = customUnit === 'WEEKS' ? Math.max(1, customEvery ?? 1) * 7 : Math.max(1, customEvery ?? 1);
      startCycle = Math.max(0, Math.floor(startDaysDiff / stepDays));
    }
  }

  const occurrences: string[] = [];
  const maxSteps = 500;
  for (let i = 0; i < maxSteps; i++) {
    const dateStr = advanceBillingCycles(
      anchorDate,
      startCycle + i,
      frequency,
      customEvery,
      customUnit,
    );
    if (dateStr > windowEnd) break;
    if (dateStr >= windowStart) {
      occurrences.push(dateStr);
    }
  }

  return occurrences;
}

export function calculateMonthlyEquivalent(
  amount: number,
  frequency: BillingFrequencyCode,
  isActivePaid: boolean,
  customEvery?: number | null,
  customUnit?: CustomIntervalUnitCode | null,
): number {
  if (!isActivePaid) return 0;

  switch (frequency) {
    case 'WEEKLY':
      return roundMoney((amount * 52) / 12);
    case 'MONTHLY':
      return roundMoney(amount);
    case 'QUARTERLY':
      return roundMoney(amount / 3);
    case 'HALF_YEARLY':
      return roundMoney(amount / 6);
    case 'YEARLY':
      return roundMoney(amount / 12);
    case 'CUSTOM': {
      const every = Math.max(1, customEvery ?? 1);
      const unit = customUnit ?? 'MONTHS';
      if (unit === 'DAYS') return roundMoney((amount * 30.4375) / every);
      if (unit === 'WEEKS') return roundMoney((amount * 52) / (12 * every));
      if (unit === 'MONTHS') return roundMoney(amount / every);
      return roundMoney(amount / (12 * every));
    }
  }
}
