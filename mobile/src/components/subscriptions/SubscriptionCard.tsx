import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';

import { CATEGORY_MAP } from '@/constants/catalog';
import { RenewalStatusBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ServiceAvatar } from '@/components/ui/ServiceAvatar';
import { useAppTheme } from '@/hooks/useAppTheme';
import { Subscription } from '@/types/subscription';
import {
  formatFrequencyLabel,
  formatRelativeDays,
  formatShortDate,
  getMonthlyEquivalent,
  getRenewalIndicator,
} from '@/utils/billing';
import { formatCurrency } from '@/utils/currency';

interface SubscriptionCardProps {
  subscription: Subscription;
  onPress: () => void;
  showMonthlyEquivalent?: boolean;
}

export function SubscriptionCard({
  subscription,
  onPress,
  showMonthlyEquivalent = false,
}: SubscriptionCardProps) {
  const { colors } = useAppTheme();
  const category = CATEGORY_MAP[subscription.categoryId] ?? CATEGORY_MAP.other;
  const indicator = getRenewalIndicator(subscription);
  const dueDate =
    subscription.isTrial && subscription.trialEndDate
      ? subscription.trialEndDate
      : subscription.nextPaymentDate;
  const monthlyEq = getMonthlyEquivalent(subscription);
  const showEq =
    showMonthlyEquivalent &&
    subscription.status === 'active' &&
    !subscription.isTrial &&
    subscription.billingFrequency !== 'monthly';

  return (
    <Card onPress={onPress} padding={14}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ServiceAvatar
          name={subscription.serviceName}
          brandColor={subscription.brandColor}
          categoryId={subscription.categoryId}
          size={44}
        />

        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 15,
                fontWeight: '700',
                color: colors.text,
                flex: 1,
              }}>
              {subscription.serviceName}
            </Text>
            <Text
              style={{
                fontSize: 15,
                fontWeight: '700',
                color: colors.text,
                fontVariant: ['tabular-nums'],
              }}>
              {subscription.isTrial ? 'Trial' : formatCurrency(subscription.amount, subscription.currency)}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                color: colors.textSecondary,
                flex: 1,
              }}>
              {category.name} • {formatFrequencyLabel(subscription.billingFrequency, subscription.customInterval)}
            </Text>
            {showEq ? (
              <Text style={{ fontSize: 11, color: colors.textMuted }}>
                ~{formatCurrency(monthlyEq, subscription.currency)}/mo
              </Text>
            ) : subscription.isTrial ? (
              <Text style={{ fontSize: 11, color: colors.textMuted }}>
                Then {formatCurrency(subscription.amount, subscription.currency)}
              </Text>
            ) : null}
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4,
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <RenewalStatusBadge indicator={indicator} />
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {formatShortDate(dueDate)} ({formatRelativeDays(dueDate)})
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textMuted} />
          </View>
        </View>
      </View>
    </Card>
  );
}
