import {
  addMonthsCalendar,
  calculateMonthlyEquivalent,
  calculateNextRenewalDate,
} from './billing.util';

describe('Backend Billing Utilities', () => {
  it('calculates exact monthly equivalents for active paid subscriptions', () => {
    expect(calculateMonthlyEquivalent(12000, 'YEARLY', true)).toBe(1000);
    expect(calculateMonthlyEquivalent(3000, 'QUARTERLY', true)).toBe(1000);
    expect(calculateMonthlyEquivalent(6000, 'HALF_YEARLY', true)).toBe(1000);
    expect(calculateMonthlyEquivalent(500, 'MONTHLY', true)).toBe(500);
    expect(calculateMonthlyEquivalent(120, 'WEEKLY', true)).toBe(520);
    expect(calculateMonthlyEquivalent(900, 'CUSTOM', true, 3, 'MONTHS')).toBe(300);
    expect(calculateMonthlyEquivalent(1999, 'MONTHLY', false)).toBe(0);
  });

  it('handles month-end clamping and leap years deterministically', () => {
    expect(addMonthsCalendar('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsCalendar('2026-01-31', 1)).toBe('2026-02-28');
    expect(calculateNextRenewalDate('2024-02-29', 'YEARLY')).toBe('2025-02-28');
    expect(calculateNextRenewalDate('2026-03-01', 'CUSTOM', 10, 'DAYS')).toBe('2026-03-11');
  });
});
