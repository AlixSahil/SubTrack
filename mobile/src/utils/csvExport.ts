import { Platform, Share } from 'react-native';

import { CATEGORY_MAP } from '@/constants/catalog';
import { PaymentHistoryRecord, Subscription } from '@/types/subscription';
import { getMonthlyEquivalent } from '@/utils/billing';

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildLocalSubscriptionsCsv(subscriptions: Subscription[]): string {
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

  const rows = subscriptions.map((sub) => [
    sub.serviceName,
    CATEGORY_MAP[sub.categoryId]?.name ?? sub.categoryId,
    sub.amount.toFixed(2),
    sub.currency,
    sub.billingFrequency.toUpperCase(),
    getMonthlyEquivalent(sub).toFixed(2),
    sub.status.toUpperCase(),
    sub.isTrial ? 'Yes' : 'No',
    sub.startDate,
    sub.nextPaymentDate,
    sub.trialEndDate ?? '',
    sub.paymentMethodLabel ?? '',
    sub.notes ?? '',
  ]);

  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join(
    '\r\n',
  );
}

export function buildLocalPaymentsCsv(
  records: PaymentHistoryRecord[],
  subscriptions: Subscription[],
): string {
  const nameById = new Map(subscriptions.map((s) => [s.id, s.serviceName]));
  const headers = ['Paid Date', 'Service Name', 'Amount', 'Currency', 'Status', 'Notes'];
  const rows = records.map((rec) => [
    rec.paidDate,
    nameById.get(rec.subscriptionId) ?? rec.subscriptionId,
    rec.amount.toFixed(2),
    rec.currency,
    rec.status.toUpperCase(),
    rec.notes ?? '',
  ]);

  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join(
    '\r\n',
  );
}

export async function shareOrDownloadCsv(filename: string, csvText: string): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  await Share.share({
    title: filename,
    message: csvText,
  });
}
