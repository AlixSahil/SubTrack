import { BadRequestException, Injectable } from '@nestjs/common';

import { calculateMonthlyEquivalent, roundMoney } from '../common/utils/billing.util';
import { Prisma, SubscriptionStatus, User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';

export type BudgetHealthStatus = 'healthy' | 'warning' | 'critical' | 'exceeded';

export interface BudgetStatusSummary {
  monthlyLimit: number;
  currency: string;
  warningThresholdPct: number;
  criticalThresholdPct: number;
  monthlySpending: number;
  utilizationPct: number;
  remaining: number;
  status: BudgetHealthStatus;
}

export function evaluateBudgetStatus(
  monthlySpending: number,
  monthlyLimit: number,
  warningThresholdPct: number,
  criticalThresholdPct: number,
  currency: string,
): BudgetStatusSummary {
  const safeLimit = Math.max(0, roundMoney(monthlyLimit));
  const safeSpending = Math.max(0, roundMoney(monthlySpending));
  const utilizationPct = safeLimit > 0 ? Math.round((safeSpending / safeLimit) * 100) : 0;
  const remaining = roundMoney(safeLimit - safeSpending);

  let status: BudgetHealthStatus = 'healthy';
  if (safeLimit > 0) {
    if (safeSpending > safeLimit) status = 'exceeded';
    else if (utilizationPct >= criticalThresholdPct) status = 'critical';
    else if (utilizationPct >= warningThresholdPct) status = 'warning';
  }

  return {
    monthlyLimit: safeLimit,
    currency,
    warningThresholdPct,
    criticalThresholdPct,
    monthlySpending: safeSpending,
    utilizationPct,
    remaining,
    status,
  };
}

@Injectable()
export class BudgetService {
  constructor(private readonly prisma: PrismaService) {}

  async getMonthlyActiveBaseline(userId: string): Promise<number> {
    const subs = await this.prisma.subscription.findMany({
      where: {
        userId,
        status: SubscriptionStatus.ACTIVE,
        isTrial: false,
      },
      select: {
        amount: true,
        billingFrequency: true,
        customIntervalEvery: true,
        customIntervalUnit: true,
      },
    });

    return roundMoney(
      subs.reduce(
        (sum, sub) =>
          sum +
          calculateMonthlyEquivalent(
            Number(sub.amount),
            sub.billingFrequency,
            true,
            sub.customIntervalEvery,
            sub.customIntervalUnit,
          ),
        0,
      ),
    );
  }

  async getBudget(user: User, knownMonthlySpending?: number): Promise<BudgetStatusSummary> {
    const [budget, monthlySpending] = await Promise.all([
      this.prisma.budget.findUnique({ where: { userId: user.id } }),
      knownMonthlySpending !== undefined
        ? Promise.resolve(knownMonthlySpending)
        : this.getMonthlyActiveBaseline(user.id),
    ]);

    return evaluateBudgetStatus(
      monthlySpending,
      budget ? Number(budget.monthlyLimit) : 0,
      budget?.warningThresholdPct ?? 70,
      budget?.criticalThresholdPct ?? 90,
      budget?.currency ?? user.preferredCurrency,
    );
  }

  async upsertBudget(user: User, dto: UpsertBudgetDto): Promise<BudgetStatusSummary> {
    const existing = await this.prisma.budget.findUnique({
      where: { userId: user.id },
    });

    const warningPct = dto.warningThresholdPct ?? existing?.warningThresholdPct ?? 70;
    const criticalPct = dto.criticalThresholdPct ?? existing?.criticalThresholdPct ?? 90;

    if (criticalPct <= warningPct) {
      throw new BadRequestException(
        'criticalThresholdPct must be greater than warningThresholdPct.',
      );
    }

    const currency = (dto.currency ?? existing?.currency ?? user.preferredCurrency).toUpperCase();

    const saved = await this.prisma.budget.upsert({
      where: { userId: user.id },
      update: {
        monthlyLimit: new Prisma.Decimal(dto.monthlyLimit.toFixed(2)),
        currency,
        warningThresholdPct: warningPct,
        criticalThresholdPct: criticalPct,
      },
      create: {
        userId: user.id,
        monthlyLimit: new Prisma.Decimal(dto.monthlyLimit.toFixed(2)),
        currency,
        warningThresholdPct: warningPct,
        criticalThresholdPct: criticalPct,
      },
    });

    const monthlySpending = await this.getMonthlyActiveBaseline(user.id);
    return evaluateBudgetStatus(
      monthlySpending,
      Number(saved.monthlyLimit),
      saved.warningThresholdPct,
      saved.criticalThresholdPct,
      saved.currency,
    );
  }
}
