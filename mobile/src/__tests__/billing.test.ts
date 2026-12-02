import { DEMO_BUDGET, createDemoSubscriptions } from '@/features/demo/demoData';
import { buildLocalCalendarProjection } from '@/hooks/useSubTrackData';
import { useAppStore } from '@/store/appStore';
import { computeDashboardSummary } from '@/utils/analytics';
import {
  addMonthsCalendar,
  calculateNextRenewalDate,
  getMonthlyEquivalent,
  projectRecurringDatesInWindow,
} from '@/utils/billing';

describe('Billing & Analytics calculations', () => {
  it('computes accurate monthly equivalents across frequencies', () => {
    expect(
      getMonthlyEquivalent({
        amount: 12000,
        billingFrequency: 'yearly',
        status: 'active',
        isTrial: false,
      }),
    ).toBe(1000);

    expect(
      getMonthlyEquivalent({
        amount: 3000,
        billingFrequency: 'quarterly',
        status: 'active',
        isTrial: false,
      }),
    ).toBe(1000);

    expect(
      getMonthlyEquivalent({
        amount: 500,
        billingFrequency: 'monthly',
        status: 'active',
        isTrial: false,
      }),
    ).toBe(500);

    expect(
      getMonthlyEquivalent({
        amount: 1999,
        billingFrequency: 'monthly',
        status: 'trial',
        isTrial: true,
      }),
    ).toBe(0);
  });

  it('handles month-end dates and leap years accurately', () => {
    expect(addMonthsCalendar('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsCalendar('2026-01-31', 1)).toBe('2026-02-28');
    expect(calculateNextRenewalDate('2024-02-29', 'yearly')).toBe('2025-02-28');
    expect(calculateNextRenewalDate('2026-03-01', 'custom', { every: 10, unit: 'days' })).toBe(
      '2026-03-11',
    );
  });

  it('computes demo dashboard totals from records dynamically', () => {
    const ref = new Date(2026, 11, 1);
    const demoSubs = createDemoSubscriptions(ref);
    const summary = computeDashboardSummary(demoSubs, DEMO_BUDGET, ref);

    expect(summary.monthlySpending).toBe(2847);
    expect(summary.annualProjection).toBe(34164);
    expect(summary.activeCount).toBe(8);
    expect(summary.trialCount).toBe(1);
    expect(summary.upcomingCount).toBe(4); // 3 active + 1 trial ending within 7d
  });

  it('prevents duplicate payment records for the same subscription and due date', () => {
    useAppStore.getState().enterDemoMode();
    const first = useAppStore.getState().markPayment('sub-netflix', 'paid', '2026-12-03');
    expect(first.ok).toBe(true);

    const dup = useAppStore.getState().markPayment('sub-netflix', 'paid', '2026-12-03');
    expect(dup.ok).toBe(false);
  });

  it('projects recurring subscription dates accurately into future calendar months', () => {
    const monthlyEnd = projectRecurringDatesInWindow(
      '2026-12-31',
      '2027-02-01',
      '2027-02-28',
      'monthly',
    );
    expect(monthlyEnd).toEqual(['2027-02-28']);

    const weekly = projectRecurringDatesInWindow(
      '2027-02-04',
      '2027-02-01',
      '2027-02-28',
      'weekly',
    );
    expect(weekly).toEqual(['2027-02-04', '2027-02-11', '2027-02-18', '2027-02-25']);

    const demoSubs = createDemoSubscriptions(new Date(2026, 11, 1));
    const projectedFeb = buildLocalCalendarProjection(demoSubs, 2027, 2);
    expect(projectedFeb.renewalCount).toBeGreaterThanOrEqual(7);
    expect(projectedFeb.monthExpectedTotal).toBeGreaterThan(2000);
    expect(projectedFeb.trialEndingCount).toBe(0);
  });
});
