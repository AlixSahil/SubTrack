import { addDaysToDateOnly, formatDateOnly } from './billing.util';

export function isValidTimeZone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function getTodayInTimeZone(timezone: string, referenceDate = new Date()): string {
  const safeTz = isValidTimeZone(timezone) ? timezone : 'UTC';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(referenceDate);
}

/**
 * Returns timezone offset in minutes relative to UTC at `instant` (positive ahead of UTC, e.g. +330 for Asia/Kolkata).
 */
export function getTimeZoneOffsetMinutes(timezone: string, instant: Date): number {
  const safeTz = isValidTimeZone(timezone) ? timezone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);

  const lookup = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  const asUtcMs = Date.UTC(
    lookup.year,
    lookup.month - 1,
    lookup.day,
    lookup.hour,
    lookup.minute,
    lookup.second,
  );

  return Math.round((asUtcMs - instant.getTime()) / 60_000);
}

/**
 * Computes the exact UTC Date corresponding to `(dueDate - daysBefore)` at `localHour:localMinute` in `timezone`.
 * Uses a two-pass offset resolution to handle DST transitions accurately.
 */
export function computeReminderScheduledAtUtc(
  dueDateIso: string,
  daysBefore: number,
  timezone: string,
  localHour = 9,
  localMinute = 0,
): Date {
  const safeTz = isValidTimeZone(timezone) ? timezone : 'UTC';
  const targetDateIso = addDaysToDateOnly(dueDateIso, -Math.max(0, daysBefore));
  const [y, m, d] = targetDateIso.split('-').map(Number);

  const naiveUtcMs = Date.UTC(y, m - 1, d, localHour, localMinute, 0, 0);
  const offset1 = getTimeZoneOffsetMinutes(safeTz, new Date(naiveUtcMs));
  const candidateUtcMs = naiveUtcMs - offset1 * 60_000;

  const offset2 = getTimeZoneOffsetMinutes(safeTz, new Date(candidateUtcMs));
  return new Date(naiveUtcMs - offset2 * 60_000);
}

export function formatReadableDateInLocale(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

export function formatUtcDateToIsoInTimeZone(date: Date, timezone: string): string {
  return getTodayInTimeZone(timezone, date) || formatDateOnly(date);
}
