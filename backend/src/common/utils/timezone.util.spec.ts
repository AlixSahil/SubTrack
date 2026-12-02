import {
  computeReminderScheduledAtUtc,
  formatReadableDateInLocale,
  getTimeZoneOffsetMinutes,
  getTodayInTimeZone,
  isValidTimeZone,
} from './timezone.util';

describe('timezone.util', () => {
  it('validates IANA timezone identifiers cleanly', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('America/New_York')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
  });

  it('computes today date in different user timezones across UTC midnight', () => {
    const utcInstant = new Date('2026-12-01T20:00:00.000Z');
    // At 20:00 UTC on Dec 1: IST (+05:30) is already Dec 2 01:30; PST (-08:00) is Dec 1 12:00
    expect(getTodayInTimeZone('Asia/Kolkata', utcInstant)).toBe('2026-12-02');
    expect(getTodayInTimeZone('America/Los_Angeles', utcInstant)).toBe('2026-12-01');
  });

  it('computes fixed and DST timezone offsets accurately', () => {
    expect(getTimeZoneOffsetMinutes('Asia/Kolkata', new Date('2026-06-01T00:00:00Z'))).toBe(330);
    // America/New_York: EST (-300m) in Dec vs EDT (-240m) in June
    expect(getTimeZoneOffsetMinutes('America/New_York', new Date('2026-12-15T12:00:00Z'))).toBe(-300);
    expect(getTimeZoneOffsetMinutes('America/New_York', new Date('2026-06-15T12:00:00Z'))).toBe(-240);
  });

  it('computes exact UTC trigger instant for 9:00 AM local across timezones and DST', () => {
    // Due 2026-12-10, 3 days before = 2026-12-07 09:00 Asia/Kolkata (+05:30) -> 03:30 UTC
    const istTrigger = computeReminderScheduledAtUtc('2026-12-10', 3, 'Asia/Kolkata', 9, 0);
    expect(istTrigger.toISOString()).toBe('2026-12-07T03:30:00.000Z');

    // Due 2026-12-10, 1 day before = 2026-12-09 09:00 America/New_York (-05:00 EST) -> 14:00 UTC
    const estTrigger = computeReminderScheduledAtUtc('2026-12-10', 1, 'America/New_York', 9, 0);
    expect(estTrigger.toISOString()).toBe('2026-12-09T14:00:00.000Z');

    // Due 2026-06-10, 1 day before = 2026-06-09 09:00 America/New_York (-04:00 EDT) -> 13:00 UTC
    const edtTrigger = computeReminderScheduledAtUtc('2026-06-10', 1, 'America/New_York', 9, 0);
    expect(edtTrigger.toISOString()).toBe('2026-06-09T13:00:00.000Z');

    // Spring-forward DST day in US (March 8, 2026): 09:00 EDT (-04:00) -> 13:00 UTC
    const dstSpringTrigger = computeReminderScheduledAtUtc(
      '2026-03-08',
      0,
      'America/New_York',
      9,
      0,
    );
    expect(dstSpringTrigger.toISOString()).toBe('2026-03-08T13:00:00.000Z');
  });

  it('formats ISO date string cleanly for push notification copy', () => {
    expect(formatReadableDateInLocale('2026-12-08')).toContain('December');
  });
});
