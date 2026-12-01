import { router, useLocalSearchParams } from 'expo-router';
import {
  Archive,
  Bell,
  CalendarClock,
  CheckCircle2,
  Edit3,
  PauseCircle,
  PlayCircle,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Badge, RenewalStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AppModal } from '@/components/ui/ModalSheet';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ServiceAvatar } from '@/components/ui/ServiceAvatar';
import { CATEGORY_MAP } from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { useToastStore } from '@/store/toastStore';
import { PaymentStatus, SubscriptionStatus } from '@/types/subscription';
import {
  calculateNextRenewalDate,
  formatFrequencyLabel,
  formatReadableDate,
  formatRelativeDays,
  getMonthlyEquivalent,
  getRenewalIndicator,
} from '@/utils/billing';
import { formatCurrency, roundMoney } from '@/utils/currency';

export default function SubscriptionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { subscriptions, paymentHistory } = useWorkspaceData();
  const subscription = subscriptions.find((item) => item.id === id);
  const {
    setSubscriptionStatus,
    convertTrial,
    deleteSubscription,
    markPayment,
  } = useWorkspaceMutations();
  const showToast = useToastStore((s) => s.showToast);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const subPayments = useMemo(
    () =>
      paymentHistory
        .filter((p) => p.subscriptionId === id)
        .sort((a, b) => b.paidDate.localeCompare(a.paidDate)),
    [paymentHistory, id],
  );

  const totalPaid = useMemo(
    () =>
      roundMoney(
        subPayments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0),
      ),
    [subPayments],
  );

  if (!subscription) {
    return (
      <ScreenContainer>
        <AppHeader title="Subscription" showBack />
        <Card padding={20}>
          <Text style={{ fontSize: 15, color: colors.textSecondary, marginBottom: 12 }}>
            This subscription could not be found.
          </Text>
          <Button label="Go to Subscriptions" onPress={() => router.replace('/(tabs)/subscriptions')} />
        </Card>
      </ScreenContainer>
    );
  }

  const category = CATEGORY_MAP[subscription.categoryId] ?? CATEGORY_MAP.other;
  const indicator = getRenewalIndicator(subscription);
  const monthlyEq = getMonthlyEquivalent(subscription);
  const dueDate =
    subscription.isTrial && subscription.trialEndDate
      ? subscription.trialEndDate
      : subscription.nextPaymentDate;

  const expectedFirstPaidDate =
    subscription.isTrial && subscription.trialEndDate
      ? calculateNextRenewalDate(
          subscription.trialEndDate,
          subscription.billingFrequency,
          subscription.customInterval,
        )
      : subscription.nextPaymentDate;

  const handleMarkPayment = async (status: PaymentStatus) => {
    try {
      await markPayment.mutateAsync({
        subscriptionId: subscription.id,
        status,
      });
      showToast({
        type: 'success',
        title: `Marked as ${status}`,
        message:
          status === 'paid' || status === 'skipped'
            ? 'Renewal date advanced to next billing cycle.'
            : 'Logged failed renewal attempt.',
      });
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'Payment not recorded',
        message: err instanceof Error ? err.message : 'Unable to record payment.',
      });
    }
  };

  const handleStatusChange = async (status: SubscriptionStatus, title: string, message?: string) => {
    try {
      await setSubscriptionStatus.mutateAsync({ id: subscription.id, status });
      showToast({ type: status === 'active' ? 'success' : 'info', title, message });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Status update failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const handleDelete = async () => {
    setDeleteConfirmOpen(false);
    try {
      await deleteSubscription.mutateAsync(subscription.id);
      showToast({ type: 'info', title: `${subscription.serviceName} deleted` });
      router.replace('/(tabs)/subscriptions');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <ScreenContainer>
      <AppHeader
        title="Details"
        showBack
        rightSlot={
          <Pressable
            onPress={() => router.push(`/subscription/${subscription.id}/edit`)}
            accessibilityLabel="Edit subscription"
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Edit3 size={17} color={colors.text} />
          </Pressable>
        }
      />

      <View style={{ gap: 16 }}>
        {/* Hero Card */}
        <Card elevated padding={18}>
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <ServiceAvatar
                name={subscription.serviceName}
                brandColor={subscription.brandColor}
                categoryId={subscription.categoryId}
                size={54}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>
                  {subscription.serviceName}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Badge label={category.name} tone="neutral" dotColor={category.color} />
                  <RenewalStatusBadge indicator={indicator} />
                </View>
              </View>
            </View>

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                backgroundColor: colors.elevated,
                borderRadius: 14,
                padding: 14,
              }}>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                  {subscription.isTrial ? 'POST-TRIAL AMOUNT' : 'BILLING AMOUNT'}
                </Text>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '800',
                    color: colors.text,
                    marginTop: 2,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(subscription.amount, subscription.currency)}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {formatFrequencyLabel(subscription.billingFrequency, subscription.customInterval)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                  MONTHLY EQUIV.
                </Text>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: colors.primary,
                    marginTop: 2,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {subscription.isTrial ? 'Free now' : formatCurrency(monthlyEq, subscription.currency)}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  Total paid: {formatCurrency(totalPaid, subscription.currency)}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Trial Conversion Callout */}
        {subscription.isTrial ? (
          <Card padding={16} style={{ backgroundColor: colors.primarySoft, borderColor: `${colors.primary}40` }}>
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color={colors.primary} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Free trial ending {formatRelativeDays(dueDate)}
                </Text>
              </View>
              <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textSecondary }}>
                Trial ends on {formatReadableDate(dueDate)}. Expected paid renewal date after
                confirmation: {formatReadableDate(expectedFirstPaidDate)}. SubTrack never converts
                trials automatically without your confirmation.
              </Text>
              <Button
                label="Confirm Paid Subscription"
                size="sm"
                loading={convertTrial.isPending}
                onPress={async () => {
                  try {
                    await convertTrial.mutateAsync(subscription.id);
                    showToast({
                      type: 'success',
                      title: 'Converted to active plan',
                      message: `${subscription.serviceName} is now tracked as active.`,
                    });
                  } catch (err) {
                    showToast({
                      type: 'error',
                      title: 'Conversion failed',
                      message: err instanceof Error ? err.message : 'Please try again.',
                    });
                  }
                }}
              />
            </View>
          </Card>
        ) : null}

        {/* Schedule & Details */}
        <Card padding={16}>
          <View style={{ gap: 12 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
              Billing schedule
            </Text>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>Start date</Text>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                {formatReadableDate(subscription.startDate)}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                {subscription.isTrial ? 'Trial ends' : 'Next renewal'}
              </Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>
                {formatReadableDate(dueDate)} ({formatRelativeDays(dueDate)})
              </Text>
            </View>

            {subscription.paymentMethodLabel ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>Payment method</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                  {subscription.paymentMethodLabel}
                </Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Bell size={14} color={colors.textMuted} />
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>Reminders</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                {subscription.reminders
                  .filter((r) => r.enabled)
                  .map((r) => (r.daysBefore === 0 ? 'Due day' : `${r.daysBefore}d`))
                  .join(', ') || 'None'}
              </Text>
            </View>

            {subscription.notes ? (
              <View style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
                <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 4 }}>Notes</Text>
                <Text style={{ fontSize: 13, lineHeight: 19, color: colors.text }}>
                  {subscription.notes}
                </Text>
              </View>
            ) : null}
          </View>
        </Card>

        {/* Manual Payment Confirmation */}
        {!subscription.isTrial && subscription.status === 'active' ? (
          <Card padding={16}>
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CalendarClock size={17} color={colors.primary} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Record current renewal ({formatReadableDate(subscription.nextPaymentDate)})
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                SubTrack never marks a payment completed automatically. Confirm once you’ve been
                billed.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  label="Mark Paid"
                  size="sm"
                  style={{ flex: 1 }}
                  leftIcon={<CheckCircle2 size={14} color="#FFFFFF" />}
                  onPress={() => handleMarkPayment('paid')}
                />
                <Button
                  label="Skipped"
                  variant="outline"
                  size="sm"
                  style={{ flex: 1 }}
                  onPress={() => handleMarkPayment('skipped')}
                />
                <Button
                  label="Failed"
                  variant="outline"
                  size="sm"
                  style={{ flex: 1 }}
                  onPress={() => handleMarkPayment('failed')}
                />
              </View>
            </View>
          </Card>
        ) : null}

        {/* Payment History */}
        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
              Payment history
            </Text>
            {subPayments.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                No payments recorded yet for this subscription.
              </Text>
            ) : (
              subPayments.map((rec) => (
                <View
                  key={rec.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderSubtle,
                  }}>
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                      {formatReadableDate(rec.paidDate)}
                    </Text>
                    {rec.notes ? (
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>{rec.notes}</Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Badge
                      label={rec.status.toUpperCase()}
                      tone={
                        rec.status === 'paid'
                          ? 'success'
                          : rec.status === 'failed'
                            ? 'danger'
                            : 'neutral'
                      }
                    />
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '700',
                        color: colors.text,
                        fontVariant: ['tabular-nums'],
                      }}>
                      {formatCurrency(rec.amount, rec.currency)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </Card>

        {/* Lifecycle Actions */}
        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>
              MANAGE STATUS
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {subscription.status === 'paused' ? (
                <Button
                  label="Resume"
                  variant="secondary"
                  size="sm"
                  leftIcon={<PlayCircle size={15} color={colors.primary} />}
                  onPress={() => handleStatusChange('active', 'Subscription resumed')}
                />
              ) : (
                <Button
                  label="Pause"
                  variant="outline"
                  size="sm"
                  leftIcon={<PauseCircle size={15} color={colors.text} />}
                  onPress={() => handleStatusChange('paused', 'Subscription paused')}
                />
              )}

              <Button
                label="Mark Cancelled"
                variant="outline"
                size="sm"
                leftIcon={<XCircle size={15} color={colors.warning} />}
                onPress={() =>
                  handleStatusChange(
                    'cancelled',
                    'Marked as cancelled',
                    'Remember to cancel on the merchant site if needed.',
                  )
                }
              />

              <Button
                label="Archive"
                variant="outline"
                size="sm"
                leftIcon={<Archive size={15} color={colors.textSecondary} />}
                onPress={() => handleStatusChange('archived', 'Subscription archived')}
              />

              <Button
                label="Delete"
                variant="danger"
                size="sm"
                leftIcon={<Trash2 size={15} color="#FFFFFF" />}
                onPress={() => setDeleteConfirmOpen(true)}
              />
            </View>
          </View>
        </Card>
      </View>

      <AppModal
        visible={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title={`Delete ${subscription.serviceName}?`}
        subtitle="This removes the subscription and its recorded payment history from SubTrack.">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            label="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setDeleteConfirmOpen(false)}
          />
          <Button label="Delete" variant="danger" style={{ flex: 1 }} onPress={handleDelete} />
        </View>
      </AppModal>
    </ScreenContainer>
  );
}
