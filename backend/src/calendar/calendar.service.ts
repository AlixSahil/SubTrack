import { BadRequestException, Injectable } from '@nestjs/common';

import {
  formatDateOnly,
  parseDateOnly,
  projectRecurringDatesInWindow,
  roundMoney,
} from '../common/utils/billing.util';
import { getTodayInTimeZone } from '../common/utils/timezone.util';
import { SubscriptionStatus, User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QueryCalendarDto } from './dto/query-calendar.dto';

export interface CalendarEventItem {
  subscriptionId: string;
  serviceName: string;
  catalogId: string | null;
  brandColor: string | null;
  category: {
    id: string;
    slug: string;
    name: string;
    color: string;
  };
  amount: number;
  currency: string;
  billingFrequency: string;
  date: string;
  eventType: 'RENEWAL' | 'TRIAL_END';
  isTrial: boolean;
  status: SubscriptionStatus;
}

export interface CalendarDayBucket {
  date: string;
  dailyTotal: number;
  count: number;
  items: CalendarEventItem[];
}

function assertIsoDateValid(isoDate: string, fieldName: string): void {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new BadRequestException(`${fieldName} is not a valid calendar date.`);
  }
}

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async getCalendar(user: User, query: QueryCalendarDto, referenceDate = new Date()) {
    const todayInTz = getTodayInTimeZone(user.timezone, referenceDate);
    const [defaultYear, defaultMonth] = todayInTz.split('-').map(Number);

    const { windowStart, windowEnd, year, month } = this.resolveWindow(
      query,
      defaultYear,
      defaultMonth,
    );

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

    const items: CalendarEventItem[] = [];

    for (const sub of subscriptions) {
      const baseAmount = Number(sub.amount);
      const baseMeta = {
        subscriptionId: sub.id,
        serviceName: sub.serviceName,
        catalogId: sub.catalogId,
        brandColor: sub.brandColor,
        category: {
          id: sub.category.id,
          slug: sub.category.slug,
          name: sub.category.name,
          color: sub.category.color,
        },
        amount: baseAmount,
        currency: sub.currency,
        billingFrequency: sub.billingFrequency,
        isTrial: sub.isTrial,
        status: sub.status,
      };

      if (sub.isTrial) {
        const trialIso = formatDateOnly(sub.trialEndDate ?? sub.nextPaymentDate);
        if (trialIso >= windowStart && trialIso <= windowEnd) {
          items.push({
            ...baseMeta,
            date: trialIso,
            eventType: 'TRIAL_END',
          });
        }
        continue;
      }

      const anchorIso = formatDateOnly(sub.nextPaymentDate);
      const dates = projectRecurringDatesInWindow(
        anchorIso,
        windowStart,
        windowEnd,
        sub.billingFrequency,
        sub.customIntervalEvery,
        sub.customIntervalUnit,
      );

      for (const date of dates) {
        items.push({
          ...baseMeta,
          date,
          eventType: 'RENEWAL',
        });
      }
    }

    items.sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.serviceName.localeCompare(b.serviceName),
    );

    const dayMap = new Map<string, CalendarEventItem[]>();
    for (const item of items) {
      const bucket = dayMap.get(item.date) ?? [];
      bucket.push(item);
      dayMap.set(item.date, bucket);
    }

    const days: CalendarDayBucket[] = Array.from(dayMap.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, dayItems]) => ({
        date,
        dailyTotal: roundMoney(
          dayItems
            .filter((entry) => entry.eventType === 'RENEWAL')
            .reduce((sum, entry) => sum + entry.amount, 0),
        ),
        count: dayItems.length,
        items: dayItems,
      }));

    const monthExpectedTotal = roundMoney(
      items
        .filter((entry) => entry.eventType === 'RENEWAL')
        .reduce((sum, entry) => sum + entry.amount, 0),
    );

    const renewalCount = items.filter((entry) => entry.eventType === 'RENEWAL').length;
    const trialEndingCount = items.filter((entry) => entry.eventType === 'TRIAL_END').length;

    return {
      year,
      month,
      windowStart,
      windowEnd,
      timezone: user.timezone,
      currency: user.preferredCurrency,
      monthExpectedTotal,
      renewalCount,
      trialEndingCount,
      days,
      items,
    };
  }

  private resolveWindow(
    query: QueryCalendarDto,
    defaultYear: number,
    defaultMonth: number,
  ): { windowStart: string; windowEnd: string; year: number; month: number } {
    if (query.startDate || query.endDate) {
      if (!query.startDate || !query.endDate) {
        throw new BadRequestException('Both startDate and endDate are required together.');
      }
      assertIsoDateValid(query.startDate, 'startDate');
      assertIsoDateValid(query.endDate, 'endDate');
      if (query.endDate < query.startDate) {
        throw new BadRequestException('endDate must be on or after startDate.');
      }
      const spanDays = Math.round(
        (parseDateOnly(query.endDate).getTime() - parseDateOnly(query.startDate).getTime()) /
          (1000 * 60 * 60 * 24),
      );
      if (spanDays > 366) {
        throw new BadRequestException('Date window cannot exceed 366 days.');
      }

      const [startY, startM] = query.startDate.split('-').map(Number);
      return {
        windowStart: query.startDate,
        windowEnd: query.endDate,
        year: startY,
        month: startM,
      };
    }

    const year = query.year ?? defaultYear;
    const month = query.month ?? defaultMonth;
    const monthStr = String(month).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

    return {
      year,
      month,
      windowStart: `${year}-${monthStr}-01`,
      windowEnd: `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
    };
  }
}
