import { ConflictException, NotFoundException } from '@nestjs/common';

import {
  BillingFrequency,
  PaymentStatus,
  Prisma,
  SubscriptionStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentHistoryService } from './payment-history.service';

describe('PaymentHistoryService', () => {
  function createMockPrisma() {
    const mockTx = {
      paymentHistory: {
        create: vi.fn(),
      },
      subscription: {
        update: vi.fn(),
      },
    };

    const prisma = {
      subscription: {
        findFirst: vi.fn(),
      },
      paymentHistory: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    return { prisma: prisma as unknown as PrismaService, raw: prisma, mockTx };
  }

  it('rejects duplicate payment records for same subscription, date, and status', async () => {
    const { prisma, raw } = createMockPrisma();
    raw.subscription.findFirst.mockResolvedValueOnce({
      id: 'sub-1',
      userId: 'user-1',
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      nextPaymentDate: new Date(Date.UTC(2026, 11, 3)),
    });
    raw.paymentHistory.findUnique.mockResolvedValueOnce({ id: 'existing-pay' });

    const service = new PaymentHistoryService(prisma);
    await expect(
      service.recordPayment('user-1', 'sub-1', { status: PaymentStatus.PAID }),
    ).rejects.toThrow(ConflictException);
  });

  it('advances monthly billing cycle preserving month-end clamping on PAID', async () => {
    const { prisma, raw, mockTx } = createMockPrisma();
    raw.subscription.findFirst.mockResolvedValueOnce({
      id: 'sub-1',
      userId: 'user-1',
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      customIntervalEvery: null,
      customIntervalUnit: null,
      nextPaymentDate: new Date(Date.UTC(2024, 0, 31)), // Jan 31 leap year
      status: SubscriptionStatus.ACTIVE,
    });
    raw.paymentHistory.findUnique.mockResolvedValueOnce(null);
    mockTx.paymentHistory.create.mockResolvedValueOnce({
      id: 'pay-1',
      subscriptionId: 'sub-1',
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      paidDate: new Date(Date.UTC(2024, 0, 31)),
      status: PaymentStatus.PAID,
      notes: null,
      createdAt: new Date(),
    });

    const service = new PaymentHistoryService(prisma);
    const res = await service.recordPayment('user-1', 'sub-1', {
      status: PaymentStatus.PAID,
    });

    expect(res.nextPaymentDate).toBe('2024-02-29');
    expect(mockTx.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-1' },
      }),
    );
  });

  it('does not advance renewal date when payment is marked FAILED', async () => {
    const { prisma, raw, mockTx } = createMockPrisma();
    raw.subscription.findFirst.mockResolvedValueOnce({
      id: 'sub-1',
      userId: 'user-1',
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      customIntervalEvery: null,
      customIntervalUnit: null,
      nextPaymentDate: new Date(Date.UTC(2026, 11, 3)),
    });
    raw.paymentHistory.findUnique.mockResolvedValueOnce(null);
    mockTx.paymentHistory.create.mockResolvedValueOnce({
      id: 'pay-2',
      subscriptionId: 'sub-1',
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      paidDate: new Date(Date.UTC(2026, 11, 3)),
      status: PaymentStatus.FAILED,
      notes: 'Card expired',
      createdAt: new Date(),
    });

    const service = new PaymentHistoryService(prisma);
    const res = await service.recordPayment('user-1', 'sub-1', {
      status: PaymentStatus.FAILED,
      notes: 'Card expired',
    });

    expect(res.nextPaymentDate).toBe('2026-12-03');
    expect(mockTx.subscription.update).not.toHaveBeenCalled();
  });

  it('throws 404 when attempting to delete another user payment record', async () => {
    const { prisma, raw } = createMockPrisma();
    raw.paymentHistory.findFirst.mockResolvedValueOnce(null);

    const service = new PaymentHistoryService(prisma);
    await expect(service.remove('user-1', 'pay-other')).rejects.toThrow(NotFoundException);
  });
});
