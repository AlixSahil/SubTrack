import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { FREE_PLAN_ACTIVE_LIMIT } from '../auth/auth.controller';
import {
  calculateMonthlyEquivalent,
  calculateNextRenewalDate,
  formatDateOnly,
  parseDateOnly,
} from '../common/utils/billing.util';
import {
  BillingFrequency,
  Prisma,
  SubscriptionStatus,
  User,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReminderSchedulerService } from '../reminders/reminder-scheduler.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { QuerySubscriptionsDto, SubscriptionSortField } from './dto/query-subscriptions.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';

function assertCalendarDate(isoDate: string, fieldName: string): Date {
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

type SubscriptionWithRelations = Prisma.SubscriptionGetPayload<{
  include: { category: true; reminders: true };
}>;

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly reminderScheduler?: ReminderSchedulerService,
  ) {}

  async findAll(user: User, query: QuerySubscriptionsDto) {
    const skip = (query.page - 1) * query.limit;

    let resolvedCategoryId: string | undefined;
    if (query.categoryId) {
      resolvedCategoryId = await this.resolveCategoryId(query.categoryId);
    }

    const where: Prisma.SubscriptionWhereInput = {
      userId: user.id,
      ...(query.status ? { status: query.status } : {}),
      ...(resolvedCategoryId ? { categoryId: resolvedCategoryId } : {}),
      ...(query.isTrial !== undefined ? { isTrial: query.isTrial } : {}),
      ...(query.search?.trim()
        ? {
            serviceName: {
              contains: query.search.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const orderBy: Prisma.SubscriptionOrderByWithRelationInput =
      query.sortBy === SubscriptionSortField.AMOUNT
        ? { amount: 'desc' }
        : query.sortBy === SubscriptionSortField.SERVICE_NAME
          ? { serviceName: 'asc' }
          : { nextPaymentDate: 'asc' };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({
        where,
        include: {
          category: true,
          reminders: { orderBy: { daysBefore: 'desc' } },
        },
        orderBy,
        skip,
        take: query.limit,
      }),
      this.prisma.subscription.count({ where }),
    ]);

    return {
      data: items.map((item) => this.serialize(item)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async findOne(user: User, id: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { id, userId: user.id },
      include: {
        category: true,
        reminders: { orderBy: { daysBefore: 'desc' } },
      },
    });

    if (!sub) {
      throw new NotFoundException('Subscription not found.');
    }

    return this.serialize(sub);
  }

  async create(user: User, dto: CreateSubscriptionDto) {
    const startDate = assertCalendarDate(dto.startDate, 'startDate');
    const nextPaymentDate = assertCalendarDate(dto.nextPaymentDate, 'nextPaymentDate');
    const trialEndDate = dto.trialEndDate
      ? assertCalendarDate(dto.trialEndDate, 'trialEndDate')
      : null;

    if (dto.billingFrequency === BillingFrequency.CUSTOM && !dto.customInterval) {
      throw new BadRequestException('customInterval is required when billingFrequency is CUSTOM.');
    }

    const isTrial = Boolean(dto.isTrial);
    const effectiveStatus: SubscriptionStatus = isTrial
      ? SubscriptionStatus.TRIAL
      : dto.status ?? SubscriptionStatus.ACTIVE;

    if (effectiveStatus === SubscriptionStatus.ACTIVE && !isTrial) {
      await this.assertFreePlanQuota(user);
    }

    const categoryId = await this.resolveCategoryId(dto.categoryId);

    const reminderInputs = dto.reminders?.length
      ? dto.reminders
      : (user.defaultReminderDays ?? [7, 3, 1, 0]).map((daysBefore) => ({
          daysBefore,
          enabled: true,
        }));

    const created = await this.prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.create({
        data: {
          userId: user.id,
          serviceName: dto.serviceName.trim(),
          catalogId: dto.catalogId,
          brandColor: dto.brandColor,
          categoryId,
          amount: new Prisma.Decimal(dto.amount.toFixed(2)),
          currency: (dto.currency ?? user.preferredCurrency ?? 'INR').toUpperCase(),
          billingFrequency: dto.billingFrequency,
          customIntervalEvery:
            dto.billingFrequency === BillingFrequency.CUSTOM ? dto.customInterval?.every : null,
          customIntervalUnit:
            dto.billingFrequency === BillingFrequency.CUSTOM ? dto.customInterval?.unit : null,
          startDate,
          nextPaymentDate,
          status: effectiveStatus,
          isTrial,
          trialEndDate,
          paymentMethodLabel: dto.paymentMethodLabel?.trim() || null,
          notes: dto.notes?.trim() || null,
          reminders: {
            create: reminderInputs.map((r) => ({
              userId: user.id,
              daysBefore: r.daysBefore,
              enabled: r.enabled,
            })),
          },
        },
        include: {
          category: true,
          reminders: { orderBy: { daysBefore: 'desc' } },
        },
      });

      return sub;
    });

    if (this.reminderScheduler) {
      await this.reminderScheduler.syncForSubscription(created.id);
    }

    return this.serialize(created);
  }

  async update(user: User, id: string, dto: UpdateSubscriptionDto) {
    const existing = await this.prisma.subscription.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      throw new NotFoundException('Subscription not found.');
    }

    const nextFrequency = dto.billingFrequency ?? existing.billingFrequency;
    if (
      nextFrequency === BillingFrequency.CUSTOM &&
      !dto.customInterval &&
      !existing.customIntervalEvery
    ) {
      throw new BadRequestException('customInterval is required when billingFrequency is CUSTOM.');
    }

    const nextIsTrial = dto.isTrial ?? existing.isTrial;
    const nextStatus = dto.status ?? existing.status;

    const becomingActivePaid =
      nextStatus === SubscriptionStatus.ACTIVE &&
      !nextIsTrial &&
      (existing.status !== SubscriptionStatus.ACTIVE || existing.isTrial);

    if (becomingActivePaid) {
      await this.assertFreePlanQuota(user);
    }

    const resolvedCategoryId = dto.categoryId
      ? await this.resolveCategoryId(dto.categoryId)
      : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.reminders) {
        await tx.reminder.deleteMany({
          where: { subscriptionId: id, userId: user.id },
        });
      }

      return tx.subscription.update({
        where: { id },
        data: {
          ...(dto.serviceName !== undefined ? { serviceName: dto.serviceName.trim() } : {}),
          ...(dto.catalogId !== undefined ? { catalogId: dto.catalogId } : {}),
          ...(dto.brandColor !== undefined ? { brandColor: dto.brandColor } : {}),
          ...(resolvedCategoryId ? { categoryId: resolvedCategoryId } : {}),
          ...(dto.amount !== undefined ? { amount: new Prisma.Decimal(dto.amount.toFixed(2)) } : {}),
          ...(dto.currency !== undefined ? { currency: dto.currency.toUpperCase() } : {}),
          ...(dto.billingFrequency !== undefined
            ? { billingFrequency: dto.billingFrequency }
            : {}),
          ...(dto.billingFrequency && dto.billingFrequency !== BillingFrequency.CUSTOM
            ? { customIntervalEvery: null, customIntervalUnit: null }
            : dto.customInterval
              ? {
                  customIntervalEvery: dto.customInterval.every,
                  customIntervalUnit: dto.customInterval.unit,
                }
              : {}),
          ...(dto.startDate !== undefined
            ? { startDate: assertCalendarDate(dto.startDate, 'startDate') }
            : {}),
          ...(dto.nextPaymentDate !== undefined
            ? { nextPaymentDate: assertCalendarDate(dto.nextPaymentDate, 'nextPaymentDate') }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.isTrial !== undefined ? { isTrial: dto.isTrial } : {}),
          ...(dto.trialEndDate !== undefined
            ? {
                trialEndDate: dto.trialEndDate
                  ? assertCalendarDate(dto.trialEndDate, 'trialEndDate')
                  : null,
              }
            : {}),
          ...(dto.paymentMethodLabel !== undefined
            ? { paymentMethodLabel: dto.paymentMethodLabel?.trim() || null }
            : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
          ...(dto.reminders
            ? {
                reminders: {
                  create: dto.reminders.map((r) => ({
                    userId: user.id,
                    daysBefore: r.daysBefore,
                    enabled: r.enabled,
                  })),
                },
              }
            : {}),
        },
        include: {
          category: true,
          reminders: { orderBy: { daysBefore: 'desc' } },
        },
      });
    });

    if (this.reminderScheduler) {
      await this.reminderScheduler.syncForSubscription(updated.id);
    }

    return this.serialize(updated);
  }

  async convertTrialToPaid(user: User, id: string) {
    const existing = await this.prisma.subscription.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      throw new NotFoundException('Subscription not found.');
    }
    if (!existing.isTrial) {
      throw new BadRequestException('Subscription is not currently marked as a free trial.');
    }

    await this.assertFreePlanQuota(user);

    const baseIso = existing.trialEndDate
      ? formatDateOnly(existing.trialEndDate)
      : formatDateOnly(new Date());
    const nextIso = calculateNextRenewalDate(
      baseIso,
      existing.billingFrequency,
      existing.customIntervalEvery,
      existing.customIntervalUnit,
    );

    const updated = await this.prisma.subscription.update({
      where: { id },
      data: {
        isTrial: false,
        status: SubscriptionStatus.ACTIVE,
        startDate: parseDateOnly(baseIso),
        nextPaymentDate: parseDateOnly(nextIso),
      },
      include: {
        category: true,
        reminders: { orderBy: { daysBefore: 'desc' } },
      },
    });

    if (this.reminderScheduler) {
      await this.reminderScheduler.syncForSubscription(updated.id);
    }

    return this.serialize(updated);
  }

  async remove(user: User, id: string) {
    const existing = await this.prisma.subscription.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Subscription not found.');
    }

    if (this.reminderScheduler) {
      await this.reminderScheduler.removeSubscriptionJobs(existing.id);
    }

    await this.prisma.subscription.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  private async assertFreePlanQuota(user: User): Promise<void> {
    if (user.planTier !== 'FREE') return;
    const count = await this.prisma.subscription.count({
      where: {
        userId: user.id,
        status: SubscriptionStatus.ACTIVE,
        isTrial: false,
      },
    });
    if (count >= FREE_PLAN_ACTIVE_LIMIT) {
      throw new ForbiddenException(
        `Free plan supports up to ${FREE_PLAN_ACTIVE_LIMIT} active subscriptions. Pause or archive an existing plan first.`,
      );
    }
  }

  private async resolveCategoryId(idOrSlug: string): Promise<string> {
    const found = await this.prisma.category.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug.toLowerCase() }],
      },
      select: { id: true },
    });
    if (!found) {
      throw new BadRequestException(`Unknown category identifier: ${idOrSlug}`);
    }
    return found.id;
  }

  private serialize(sub: SubscriptionWithRelations) {
    const amount = Number(sub.amount);
    const isActivePaid = sub.status === SubscriptionStatus.ACTIVE && !sub.isTrial;
    return {
      id: sub.id,
      serviceName: sub.serviceName,
      catalogId: sub.catalogId,
      brandColor: sub.brandColor,
      categoryId: sub.categoryId,
      category: {
        id: sub.category.id,
        slug: sub.category.slug,
        name: sub.category.name,
        icon: sub.category.icon,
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
      customInterval:
        sub.billingFrequency === BillingFrequency.CUSTOM && sub.customIntervalEvery
          ? { every: sub.customIntervalEvery, unit: sub.customIntervalUnit }
          : null,
      startDate: formatDateOnly(sub.startDate),
      nextPaymentDate: formatDateOnly(sub.nextPaymentDate),
      status: sub.status,
      isTrial: sub.isTrial,
      trialEndDate: sub.trialEndDate ? formatDateOnly(sub.trialEndDate) : null,
      paymentMethodLabel: sub.paymentMethodLabel,
      notes: sub.notes,
      reminders: sub.reminders.map((r) => ({
        id: r.id,
        daysBefore: r.daysBefore,
        enabled: r.enabled,
      })),
      createdAt: sub.createdAt,
      updatedAt: sub.updatedAt,
    };
  }
}
