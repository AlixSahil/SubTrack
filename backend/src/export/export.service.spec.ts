import { BillingFrequency, PaymentStatus, Prisma, SubscriptionStatus } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { ExportService, escapeCsvCell } from './export.service';

describe('ExportService', () => {
  it('escapes quotes, commas, and neutralizes spreadsheet formula injection', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+100')).toBe("'+100");
    expect(escapeCsvCell('Netflix, HD')).toBe('"Netflix, HD"');
    expect(escapeCsvCell(null)).toBe('');
  });

  it('exports subscriptions and payment history CSV with accurate monthly equivalents', async () => {
    const mockPrisma = {
      subscription: {
        findMany: vi.fn().mockResolvedValue([
          {
            serviceName: 'Netflix',
            category: { name: 'Entertainment', slug: 'entertainment' },
            amount: new Prisma.Decimal('649.00'),
            currency: 'INR',
            billingFrequency: BillingFrequency.MONTHLY,
            customIntervalEvery: null,
            customIntervalUnit: null,
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
            startDate: new Date(Date.UTC(2026, 0, 1)),
            nextPaymentDate: new Date(Date.UTC(2026, 11, 3)),
            trialEndDate: null,
            paymentMethodLabel: 'HDFC Card',
            notes: '=formula-test',
          },
        ]),
      },
      paymentHistory: {
        findMany: vi.fn().mockResolvedValue([
          {
            paidDate: new Date(Date.UTC(2026, 11, 3)),
            subscription: { serviceName: 'Netflix' },
            amount: new Prisma.Decimal('649.00'),
            currency: 'INR',
            status: PaymentStatus.PAID,
            notes: 'Paid cleanly',
          },
        ]),
      },
    } as unknown as PrismaService;

    const service = new ExportService(mockPrisma);

    const subsCsv = await service.exportSubscriptionsCsv('user-1');
    const subsLines = subsCsv.split('\r\n');
    expect(subsLines[0]).toContain('Service Name,Category,Amount,Currency');
    expect(subsLines[1]).toContain('Netflix,Entertainment,649.00,INR,MONTHLY,649.00,ACTIVE,No');
    expect(subsLines[1]).toContain("'=formula-test");

    const payCsv = await service.exportPaymentsCsv('user-1');
    const payLines = payCsv.split('\r\n');
    expect(payLines[0]).toBe('Paid Date,Service Name,Amount,Currency,Status,Notes');
    expect(payLines[1]).toBe('2026-12-03,Netflix,649.00,INR,PAID,Paid cleanly');
  });
});
