import { Injectable } from '@nestjs/common';

import {
  addDaysToDateOnly,
  calculateMonthlyEquivalent,
  formatDateOnly,
  parseDateOnly,
  roundMoney,
} from '../common/utils/billing.util';
import { SubscriptionStatus, User } from '../generated/prisma/client';
import { QueryPaymentHistoryDto } from '../payment-history/dto/query-payment-history.dto';
import { RecordPaymentDto } from '../payment-history/dto/record-payment.dto';
import { PaymentHistoryService } from '../payment-history/payment-history.service';
import { PrismaService } from '../prisma/prisma.service';

function getTodayInTimezone(timezone: string, referenceDate = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(referenceDate);
  } catch {
    return formatDateOnly(referenceDate);
  }
}

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentHistoryService: PaymentHistoryService,
  ) {}

  async getUpcoming(user: User, days = 30, referenceDate = new Date()) {
    const todayStr = getTodayInTimezone(user.timezone, referenceDate);
    const windowEndStr = addDaysToDateOnly(todayStr, days);
    const todayMs = parseDateOnly(todayStr).getTime();

    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        userId: user.id,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
      },
      include: {
        category: true,
      },
      orderBy: { nextPaymentDate: 'asc' },
    });

    const items = subscriptions
      .map((sub) => {
        const dueDate =
          sub.isTrial && sub.trialEndDate
            ? formatDateOnly(sub.trialEndDate)
            : formatDateOnly(sub.nextPaymentDate);
        const daysRemaining = Math.round(
          (parseDateOnly(dueDate).getTime() - todayMs) / (1000 * 60 * 60 * 24),
        );
        const amount = Number(sub.amount);
        const isActivePaid = sub.status === SubscriptionStatus.ACTIVE && !sub.isTrial;
        return {
          id: sub.id,
          serviceName: sub.serviceName,
          catalogId: sub.catalogId,
          brandColor: sub.brandColor,
          category: {
            id: sub.category.id,
            slug: sub.category.slug,
            name: sub.category.name,
            color: sub.category.color,
          },
          amount,
          monthlyEquivalent: calculateMonthlyEquivalent(
            amount,
            sub.billingFrequency,
            isActivePaid,
            sub.customIntervalEvery,
            sub.customIntervalUnit,
          ),
          currency: sub.currency,
          billingFrequency: sub.billingFrequency,
          dueDate,
          daysRemaining,
          status: sub.status,
          isTrial: sub.isTrial,
        };
      })
      .filter((item) => item.dueDate >= todayStr && item.dueDate <= windowEndStr)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const upcomingAmountTotal = roundMoney(
      items.filter((i) => !i.isTrial).reduce((sum, i) => sum + i.amount, 0),
    );

    const monthlyEquivalentTotal = roundMoney(
      subscriptions
        .filter((s) => s.status === SubscriptionStatus.ACTIVE && !s.isTrial)
        .reduce(
          (sum, s) =>
            sum +
            calculateMonthlyEquivalent(
              Number(s.amount),
              s.billingFrequency,
              true,
              s.customIntervalEvery,
              s.customIntervalUnit,
            ),
          0,
        ),
    );

    return {
      windowStart: todayStr,
      windowEnd: windowEndStr,
      currency: user.preferredCurrency,
      upcomingAmountTotal,
      monthlyEquivalentTotal,
      count: items.length,
      items,
    };
  }

  getHistory(user: User, query: QueryPaymentHistoryDto) {
    return this.paymentHistoryService.findAll(user.id, query);
  }

  markPaid(user: User, subscriptionId: string, dto: RecordPaymentDto) {
    return this.paymentHistoryService.recordPayment(user.id, subscriptionId, dto);
  }
}
