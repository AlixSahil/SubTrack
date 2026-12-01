import { CURRENCY_OPTIONS } from '@/constants/catalog';

const CURRENCY_SYMBOLS: Record<string, string> = CURRENCY_OPTIONS.reduce(
  (acc, item) => {
    acc[item.code] = item.symbol;
    return acc;
  },
  {} as Record<string, string>,
);

export function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;
}

export function formatCurrency(
  amount: number,
  currency = 'INR',
  options?: { compact?: boolean; decimals?: number },
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const code = currency.toUpperCase();
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  const hasFraction = Math.abs(safeAmount % 1) > 0.004;
  const maxDigits = options?.decimals ?? (hasFraction ? 2 : 0);

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: maxDigits,
      minimumFractionDigits: options?.decimals ?? 0,
      notation: options?.compact ? 'compact' : 'standard',
    }).format(safeAmount);
  } catch {
    return `${getCurrencySymbol(code)}${safeAmount.toFixed(maxDigits)}`;
  }
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
