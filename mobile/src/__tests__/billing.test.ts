import { DEMO_BUDGET, createDemoSubscriptions } from '@/features/demo/demoData';
import { useAppStore } from '@/store/appStore';
import { computeDashboardSummary } from '@/utils/analytics';
import {
  addMonthsCalendar,
  calculateNextRenewalDate,
  getMonthlyEquivalent,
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
});
