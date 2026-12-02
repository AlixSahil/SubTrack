import {
  mapApiPaymentToModel,
  mapApiSubscriptionToModel,
  mapApiUserToProfile,
  mapInputToApiPayload,
} from '@/services/subtrackApi';
import { isSupabaseConfigured } from '@/services/supabase';
import { buildLocalPaymentsCsv, buildLocalSubscriptionsCsv, escapeCsvCell } from '@/utils/csvExport';

describe('API Contract & Mapper Consistency', () => {
  it('maps backend API subscription payload into mobile Subscription model cleanly', () => {
    const mapped = mapApiSubscriptionToModel({
      id: 'sub-uuid-1',
      serviceName: 'Microsoft 365',
      catalogId: 'microsoft-365',
      brandColor: '#D83B01',
      categoryId: 'cat-uuid',
      category: {
        id: 'cat-uuid',
        slug: 'productivity',
        name: 'Productivity',
        icon: 'Briefcase',
        color: '#3B82F6',
      },
      amount: 4896,
      currency: 'INR',
      billingFrequency: 'YEARLY',
      customInterval: null,
      startDate: '2026-01-01',
      nextPaymentDate: '2027-01-01',
      status: 'ACTIVE',
      isTrial: false,
      trialEndDate: null,
      paymentMethodLabel: 'HDFC Card',
      notes: 'Annual plan',
      reminders: [{ id: 'rem-1', daysBefore: 7, enabled: true }],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    expect(mapped.categoryId).toBe('productivity');
    expect(mapped.billingFrequency).toBe('yearly');
    expect(mapped.status).toBe('active');
    expect(mapped.amount).toBe(4896);
    expect(mapped.reminders[0].daysBefore).toBe(7);
  });

  it('serializes mobile create input into NestJS enum-cased DTO payload', () => {
    const dto = mapInputToApiPayload({
      serviceName: 'Gym',
      categoryId: 'fitness',
      amount: 2400,
      currency: 'INR',
      billingFrequency: 'custom',
      customInterval: { every: 3, unit: 'months' },
      startDate: '2026-12-01',
      nextPaymentDate: '2027-03-01',
      status: 'active',
      isTrial: false,
      reminders: [{ daysBefore: 3, enabled: true }],
    });

    expect(dto.billingFrequency).toBe('CUSTOM');
    expect(dto.customInterval).toEqual({ every: 3, unit: 'MONTHS' });
    expect(dto.status).toBe('ACTIVE');
  });

  it('maps API user and payment history records accurately', () => {
    const user = mapApiUserToProfile({
      id: 'u1',
      name: 'Aarav',
      email: 'a@subtrack.app',
      preferredCurrency: 'INR',
      timezone: 'Asia/Kolkata',
      planTier: 'FREE',
      notificationsEnabled: true,
      defaultReminderDays: [7, 3, 1, 0],
      onboardingCompleted: true,
    });
    expect(user.planTier).toBe('free');

    const pay = mapApiPaymentToModel({
      id: 'p1',
      subscriptionId: 's1',
      amount: 649,
      currency: 'INR',
      paidDate: '2026-12-03',
      status: 'PAID',
      notes: 'Confirmed',
      createdAt: '2026-12-03T10:00:00.000Z',
    });
    expect(pay.status).toBe('paid');
  });

  it('reports Supabase as unconfigured when placeholder env vars are absent', () => {
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('builds formula-safe CSV exports for subscriptions and payment history', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    const subsCsv = buildLocalSubscriptionsCsv([
      {
        id: 's1',
        serviceName: 'Netflix',
        categoryId: 'entertainment',
        amount: 649,
        currency: 'INR',
        billingFrequency: 'monthly',
        startDate: '2026-01-01',
        nextPaymentDate: '2026-12-03',
        status: 'active',
        isTrial: false,
        reminders: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ]);
    expect(subsCsv).toContain('Netflix,Entertainment,649.00,INR,MONTHLY,649.00');

    const payCsv = buildLocalPaymentsCsv(
      [
        {
          id: 'p1',
          subscriptionId: 's1',
          amount: 649,
          currency: 'INR',
          paidDate: '2026-12-03',
          status: 'paid',
          notes: 'UPI',
          createdAt: '2026-12-03T00:00:00Z',
        },
      ],
      [
        {
          id: 's1',
          serviceName: 'Netflix',
          categoryId: 'entertainment',
          amount: 649,
          currency: 'INR',
          billingFrequency: 'monthly',
          startDate: '2026-01-01',
          nextPaymentDate: '2026-12-03',
          status: 'active',
          isTrial: false,
          reminders: [],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
    );
    expect(payCsv).toContain('2026-12-03,Netflix,649.00,INR,PAID,UPI');
  });
});
