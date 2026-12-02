import { Injectable } from '@nestjs/common';

import { calculateMonthlyEquivalent, formatDateOnly } from '../common/utils/billing.util';
import { SubscriptionStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  // Neutralize spreadsheet formula injection when CSV opens in Excel / Sheets
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

@Injectable()
export class ExportService {
  constructor(private readonly prisma: PrismaService) {}

  async exportSubscriptionsCsv(userId: string): Promise<string> {
    const subs = await this.prisma.subscription.findMany({
      where: { userId },
      include: { category: { select: { name: true, slug: true } } },
      orderBy: [{ status: 'asc' }, { nextPaymentDate: 'asc' }],
    });

    const headers = [
      'Service Name',
      'Category',
      'Amount',
      'Currency',
      'Billing Frequency',
      'Monthly Equivalent',
      'Status',
      'Is Trial',
      'Start Date',
      'Next Payment Date',
      'Trial End Date',
      'Payment Method',
      'Notes',
    ];

    const rows = subs.map((sub) => {
      const amount = Number(sub.amount);
      const isActivePaid = sub.status === SubscriptionStatus.ACTIVE && !sub.isTrial;
      const monthlyEq = calculateMonthlyEquivalent(
        amount,
        sub.billingFrequency,
        isActivePaid,
        sub.customIntervalEvery,
        sub.customIntervalUnit,
      );
      return [
        sub.serviceName,
        sub.category.name,
        amount.toFixed(2),
        sub.currency,
        sub.billingFrequency,
        monthlyEq.toFixed(2),
        sub.status,
        sub.isTrial ? 'Yes' : 'No',
        formatDateOnly(sub.startDate),
        formatDateOnly(sub.nextPaymentDate),
        sub.trialEndDate ? formatDateOnly(sub.trialEndDate) : '',
        sub.paymentMethodLabel ?? '',
        sub.notes ?? '',
      ];
    });

    return toCsv(headers, rows);
  }

  async exportPaymentsCsv(userId: string): Promise<string> {
    const records = await this.prisma.paymentHistory.findMany({
      where: { userId },
      include: {
        subscription: { select: { serviceName: true } },
      },
      orderBy: [{ paidDate: 'desc' }, { createdAt: 'desc' }],
    });

    const headers = ['Paid Date', 'Service Name', 'Amount', 'Currency', 'Status', 'Notes'];
    const rows = records.map((rec) => [
      formatDateOnly(rec.paidDate),
      rec.subscription.serviceName,
      Number(rec.amount).toFixed(2),
      rec.currency,
      rec.status,
      rec.notes ?? '',
    ]);

    return toCsv(headers, rows);
  }
}
