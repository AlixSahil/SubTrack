import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { AlertTriangle, CheckCircle2, Wallet } from 'lucide-react-native';
import React, { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { useToastStore } from '@/store/toastStore';
import { computeDashboardSummary } from '@/utils/analytics';
import { formatCurrency } from '@/utils/currency';

const budgetSchema = z
  .object({
    monthlyLimitText: z
      .string()
      .trim()
      .refine((v) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0;
      }, 'Enter a valid non-negative monthly budget'),
    warningPctText: z
      .string()
      .trim()
      .refine((v) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 10 && n <= 99;
      }, 'Warning threshold must be between 10% and 99%'),
    criticalPctText: z
      .string()
      .trim()
      .refine((v) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 20 && n <= 100;
      }, 'Critical threshold must be between 20% and 100%'),
  })
  .refine((vals) => Number(vals.criticalPctText) > Number(vals.warningPctText), {
    message: 'Critical threshold must exceed warning threshold',
    path: ['criticalPctText'],
  });

type BudgetForm = z.infer<typeof budgetSchema>;

export default function BudgetScreen() {
  const { colors } = useAppTheme();
  const { user, subscriptions, budget } = useWorkspaceData();
  const { updateBudget } = useWorkspaceMutations();
  const showToast = useToastStore((s) => s.showToast);

  const currency = user?.preferredCurrency ?? budget.currency;
  const summary = useMemo(
    () => computeDashboardSummary(subscriptions, budget),
    [subscriptions, budget],
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BudgetForm>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      monthlyLimitText: String(budget.monthlyLimit),
      warningPctText: String(budget.warningThresholdPct),
      criticalPctText: String(budget.criticalThresholdPct),
    },
  });

  useEffect(() => {
    reset({
      monthlyLimitText: String(budget.monthlyLimit),
      warningPctText: String(budget.warningThresholdPct),
      criticalPctText: String(budget.criticalThresholdPct),
    });
  }, [budget.monthlyLimit, budget.warningThresholdPct, budget.criticalThresholdPct, reset]);

  const onSave = async (data: BudgetForm) => {
    try {
      await updateBudget.mutateAsync({
        monthlyLimit: Number(data.monthlyLimitText),
        warningThresholdPct: Number(data.warningPctText),
        criticalThresholdPct: Number(data.criticalPctText),
        currency,
      });
      showToast({ type: 'success', title: 'Monthly budget updated' });
      router.back();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        message: err instanceof Error ? err.message : 'Unable to save monthly budget.',
      });
    }
  };

  const statusTone =
    summary.budgetStatus === 'exceeded' || summary.budgetStatus === 'critical'
      ? 'danger'
      : summary.budgetStatus === 'warning'
        ? 'warning'
        : 'success';

  const statusLabel =
    summary.budgetStatus === 'exceeded'
      ? 'Budget exceeded'
      : summary.budgetStatus === 'critical'
        ? `${budget.criticalThresholdPct}%+ threshold reached`
        : summary.budgetStatus === 'warning'
          ? `${budget.warningThresholdPct}%+ threshold reached`
          : 'On track';

  const barColor =
    statusTone === 'danger'
      ? colors.danger
      : statusTone === 'warning'
        ? colors.warning
        : colors.success;

  return (
    <ScreenContainer keyboardAware>
      <AppHeader
        title="Monthly budget"
        subtitle="Set spending limits and alert thresholds"
        showBack
      />

      <View style={{ gap: 16 }}>
        <Card elevated padding={18}>
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {statusTone === 'success' ? (
                  <CheckCircle2 size={18} color={colors.success} />
                ) : (
                  <AlertTriangle size={18} color={barColor} />
                )}
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Current utilization
                </Text>
              </View>
              <Badge label={statusLabel} tone={statusTone} />
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <View>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>Monthly spending</Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>
                  {formatCurrency(summary.monthlySpending, currency)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  {summary.budgetRemaining >= 0 ? 'Remaining' : 'Over budget'}
                </Text>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: summary.budgetRemaining >= 0 ? colors.success : colors.danger,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(Math.abs(summary.budgetRemaining), currency)}
                </Text>
              </View>
            </View>

            <View
              style={{
                height: 10,
                borderRadius: 999,
                backgroundColor: colors.elevated,
                overflow: 'hidden',
              }}>
              <View
                style={{
                  height: '100%',
                  width: `${Math.min(100, summary.budgetUtilizationPct)}%`,
                  borderRadius: 999,
                  backgroundColor: barColor,
                }}
              />
            </View>

            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {summary.budgetUtilizationPct}% of {formatCurrency(budget.monthlyLimit, currency)} limit used
            </Text>
          </View>
        </Card>

        <Card padding={18}>
          <View style={{ gap: 14 }}>
            <Controller
              control={control}
              name="monthlyLimitText"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label={`Monthly budget limit (${currency})`}
                  keyboardType="numeric"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.monthlyLimitText?.message}
                  leftIcon={<Wallet size={18} color={colors.textMuted} />}
                />
              )}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Controller
                  control={control}
                  name="warningPctText"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label="Warning alert (%)"
                      keyboardType="number-pad"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.warningPctText?.message}
                    />
                  )}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Controller
                  control={control}
                  name="criticalPctText"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <Input
                      label="Critical alert (%)"
                      keyboardType="number-pad"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      error={errors.criticalPctText?.message}
                    />
                  )}
                />
              </View>
            </View>

            <Button
              label="Save Budget"
              size="lg"
              fullWidth
              loading={updateBudget.isPending}
              onPress={handleSubmit(onSave)}
            />
          </View>
        </Card>
      </View>
    </ScreenContainer>
  );
}
