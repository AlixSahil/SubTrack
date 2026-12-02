import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import {
  calculateNextRenewalDate,
  formatDateOnly,
  parseDateOnly,
} from '../common/utils/billing.util';
import { PaymentStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReminderSchedulerService } from '../reminders/reminder-scheduler.service';
import { QueryPaymentHistoryDto } from './dto/query-payment-history.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';

function assertValidDate(isoDate: string, fieldName: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new BadRequestException(`${fieldName} is not a valid calendar date.`);
  }
  return dt;
}

@Injectable()
export class PaymentHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly reminderScheduler?: ReminderSchedulerService,
  ) {}

  async findAll(userId: string, query: QueryPaymentHistoryDto) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.PaymentHistoryWhereInput = {
      userId,
      ...(query.subscriptionId ? { subscriptionId: query.subscriptionId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.paymentHistory.findMany({
        where,
        include: {
          subscription: {
            select: {
              id: true,
              serviceName: true,
              brandColor: true,
              category: {
                select: { slug: true, name: true, color: true },
              },
            },
          },
        },
        orderBy: [{ paidDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
      this.prisma.paymentHistory.count({ where }),
    ]);

    return {
      data: items.map((item) => ({
        id: item.id,
        subscriptionId: item.subscriptionId,
        subscription: item.subscription,
        amount: Number(item.amount),
        currency: item.currency,
        paidDate: formatDateOnly(item.paidDate),
        status: item.status,
        notes: item.notes,
        createdAt: item.createdAt,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async recordPayment(userId: string, subscriptionId: string, dto: RecordPaymentDto) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { id: subscriptionId, userId },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found.');
    }

    const status = dto.status ?? PaymentStatus.PAID;
    const effectiveDateStr = dto.paidDate ?? formatDateOnly(subscription.nextPaymentDate);
    const effectiveDate = assertValidDate(effectiveDateStr, 'paidDate');

    const duplicate = await this.prisma.paymentHistory.findUnique({
      where: {
        subscriptionId_paidDate_status: {
          subscriptionId,
          paidDate: effectiveDate,
          status,
        },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException(
        `A ${status.toLowerCase()} payment record already exists for ${effectiveDateStr}.`,
      );
    }

    const shouldAdvanceCycle =
      status === PaymentStatus.PAID || status === PaymentStatus.SKIPPED;
    const nextRenewalStr = shouldAdvanceCycle
      ? calculateNextRenewalDate(
          effectiveDateStr,
          subscription.billingFrequency,
          subscription.customIntervalEvery,
          subscription.customIntervalUnit,
        )
      : formatDateOnly(subscription.nextPaymentDate);

    const record = await this.prisma.$transaction(async (tx) => {
      const created = await tx.paymentHistory.create({
        data: {
          userId,
          subscriptionId,
          amount: subscription.amount,
          currency: subscription.currency,
          paidDate: effectiveDate,
          status,
          notes: dto.notes?.trim() || null,
        },
      });

      if (shouldAdvanceCycle) {
        await tx.subscription.update({
          where: { id: subscription.id },
          data: {
            nextPaymentDate: parseDateOnly(nextRenewalStr),
          },
        });
      }

      return created;
    });

    if (shouldAdvanceCycle && this.reminderScheduler) {
      await this.reminderScheduler.syncForSubscription(subscription.id);
    }

    return {
      payment: {
        id: record.id,
        subscriptionId: record.subscriptionId,
        amount: Number(record.amount),
        currency: record.currency,
        paidDate: formatDateOnly(record.paidDate),
        status: record.status,
        notes: record.notes,
        createdAt: record.createdAt,
      },
      nextPaymentDate: nextRenewalStr,
    };
  }

  async remove(userId: string, paymentId: string) {
    const existing = await this.prisma.paymentHistory.findFirst({
      where: { id: paymentId, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Payment history record not found.');
    }

    await this.prisma.paymentHistory.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }
}
