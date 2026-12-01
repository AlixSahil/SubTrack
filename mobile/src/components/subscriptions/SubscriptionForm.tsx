import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Search, Sparkles } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { z } from 'zod';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ServiceAvatar } from '@/components/ui/ServiceAvatar';
import {
  CATEGORIES,
  CURRENCY_OPTIONS,
  REMINDER_DAY_OPTIONS,
} from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useCatalogServices } from '@/hooks/useSubTrackData';
import { CreateSubscriptionInput } from '@/store/appStore';
import {
  BillingFrequency,
  CatalogService,
  CategoryId,
  CustomIntervalUnit,
  SubscriptionStatus,
} from '@/types/subscription';
import {
  addDaysToDateString,
  calculateNextRenewalDate,
  toDateOnlyString,
} from '@/utils/billing';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(val: string): boolean {
  if (!dateRegex.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const subscriptionSchema = z.object({
  serviceName: z.string().trim().min(1, 'Service name is required').max(80, 'Name too long'),
  categoryId: z.enum([
    'entertainment',
    'music',
    'productivity',
    'cloud_storage',
    'ai_tools',
    'fitness',
    'education',
    'utilities',
    'other',
  ]),
  amountText: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0;
    }, 'Enter a valid non-negative amount'),
  currency: z.string().min(3).max(5),
  billingFrequency: z.enum(['weekly', 'monthly', 'quarterly', 'half_yearly', 'yearly', 'custom']),
  customEveryText: z.string().optional(),
  customUnit: z.enum(['days', 'weeks', 'months', 'years']),
  startDate: z.string().refine(isValidIsoDate, 'Use YYYY-MM-DD format'),
  nextPaymentDate: z.string().refine(isValidIsoDate, 'Use YYYY-MM-DD format'),
  isTrial: z.boolean(),
  trialEndDate: z.string().optional(),
  status: z.enum(['active', 'trial', 'paused', 'cancelled', 'archived']),
  paymentMethodLabel: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

type FormValues = z.infer<typeof subscriptionSchema>;

interface SubscriptionFormProps {
  mode: 'create' | 'edit';
  initialValue?: Partial<CreateSubscriptionInput>;
  defaultCurrency?: string;
  defaultReminderDays?: number[];
  activeCount?: number;
  planTier?: 'free' | 'premium';
  submitting?: boolean;
  onSubmit: (payload: CreateSubscriptionInput) => void | Promise<void>;
}

const FREQUENCIES: { key: BillingFrequency; label: string }[] = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'half_yearly', label: 'Half-yearly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'custom', label: 'Custom' },
];

const CUSTOM_UNITS: CustomIntervalUnit[] = ['days', 'weeks', 'months', 'years'];

export function SubscriptionForm({
  mode,
  initialValue,
  defaultCurrency = 'INR',
  defaultReminderDays = [7, 3, 1, 0],
  activeCount = 0,
  planTier = 'free',
  submitting = false,
  onSubmit,
}: SubscriptionFormProps) {
  const { colors } = useAppTheme();
  const catalogServices = useCatalogServices();
  const today = toDateOnlyString(new Date());

  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string | undefined>(
    initialValue?.catalogId,
  );
  const [brandColor, setBrandColor] = useState<string | undefined>(initialValue?.brandColor);
  const [enabledDays, setEnabledDays] = useState<number[]>(
    initialValue?.reminders
      ? initialValue.reminders.filter((r) => r.enabled).map((r) => r.daysBefore)
      : defaultReminderDays,
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(subscriptionSchema),
    defaultValues: {
      serviceName: initialValue?.serviceName ?? '',
      categoryId: initialValue?.categoryId ?? 'entertainment',
      amountText: initialValue?.amount !== undefined ? String(initialValue.amount) : '',
      currency: initialValue?.currency ?? defaultCurrency,
      billingFrequency: initialValue?.billingFrequency ?? 'monthly',
      customEveryText: String(initialValue?.customInterval?.every ?? 2),
      customUnit: initialValue?.customInterval?.unit ?? 'months',
      startDate: initialValue?.startDate ?? today,
      nextPaymentDate:
        initialValue?.nextPaymentDate ?? calculateNextRenewalDate(today, 'monthly'),
      isTrial: initialValue?.isTrial ?? false,
      trialEndDate: initialValue?.trialEndDate ?? addDaysToDateString(today, 14),
      status: initialValue?.status ?? 'active',
      paymentMethodLabel: initialValue?.paymentMethodLabel ?? '',
      notes: initialValue?.notes ?? '',
    },
  });

  const frequency = useWatch({ control, name: 'billingFrequency' });
  const isTrial = useWatch({ control, name: 'isTrial' });
  const startDate = useWatch({ control, name: 'startDate' });
  const customEveryText = useWatch({ control, name: 'customEveryText' });
  const customUnit = useWatch({ control, name: 'customUnit' });

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return catalogServices;
    return catalogServices.filter((item) => item.name.toLowerCase().includes(q));
  }, [catalogSearch, catalogServices]);

  const handleSelectCatalog = (service: CatalogService) => {
    setSelectedCatalogId(service.id);
    setBrandColor(service.brandColor);
    setValue('serviceName', service.name, { shouldValidate: true });
    setValue('categoryId', service.categoryId);
    setValue('billingFrequency', service.defaultFrequency);
    if (isValidIsoDate(startDate)) {
      setValue('nextPaymentDate', calculateNextRenewalDate(startDate, service.defaultFrequency));
    }
  };

  const handleFrequencyChange = (nextFreq: BillingFrequency) => {
    setValue('billingFrequency', nextFreq);
    if (isValidIsoDate(startDate)) {
      const every = Math.max(1, Number(customEveryText) || 1);
      setValue(
        'nextPaymentDate',
        calculateNextRenewalDate(
          startDate,
          nextFreq,
          nextFreq === 'custom' ? { every, unit: customUnit } : undefined,
        ),
      );
    }
  };

  const toggleReminder = (days: number) => {
    setEnabledDays((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => b - a),
    );
  };

  const atFreeLimit = mode === 'create' && planTier === 'free' && activeCount >= 10;

  const submitForm = (values: FormValues) => {
    const amount = Number(values.amountText);
    const every = Math.max(1, Number(values.customEveryText) || 1);
    const status: SubscriptionStatus = values.isTrial ? 'trial' : values.status === 'trial' ? 'active' : values.status;

    onSubmit({
      serviceName: values.serviceName.trim(),
      catalogId: selectedCatalogId,
      categoryId: values.categoryId as CategoryId,
      amount: Number.isFinite(amount) ? amount : 0,
      currency: values.currency,
      billingFrequency: values.billingFrequency,
      customInterval:
        values.billingFrequency === 'custom'
          ? { every, unit: values.customUnit }
          : undefined,
      startDate: values.startDate,
      nextPaymentDate: values.nextPaymentDate,
      status,
      isTrial: values.isTrial,
      trialEndDate:
        values.isTrial && values.trialEndDate && isValidIsoDate(values.trialEndDate)
          ? values.trialEndDate
          : undefined,
      paymentMethodLabel: values.paymentMethodLabel?.trim() || undefined,
      notes: values.notes?.trim() || undefined,
      reminders: REMINDER_DAY_OPTIONS.map((opt) => ({
        daysBefore: opt.days,
        enabled: enabledDays.includes(opt.days),
      })),
      brandColor,
    });
  };

  return (
    <View style={{ gap: 16 }}>
      {atFreeLimit ? (
        <Card padding={14} style={{ backgroundColor: colors.warningSoft, borderColor: `${colors.warning}50` }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Sparkles size={18} color={colors.warning} />
            <Text style={{ flex: 1, fontSize: 13, color: colors.text }}>
              Free plan allows up to 10 active subscriptions. Pause or archive an existing plan, or
              add this as a free trial/paused entry.
            </Text>
          </View>
        </Card>
      ) : null}

      {/* Predefined Service Catalog (Create Mode) */}
      {mode === 'create' ? (
        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                Quick-pick from catalog
              </Text>
              <Badge label="Confirm your own price" tone="neutral" />
            </View>
            <Input
              placeholder="Search Netflix, ChatGPT, Google One..."
              value={catalogSearch}
              onChangeText={setCatalogSearch}
              leftIcon={<Search size={16} color={colors.textMuted} />}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {filteredCatalog.map((service) => {
                const selected = selectedCatalogId === service.id;
                return (
                  <Pressable
                    key={service.id}
                    onPress={() => handleSelectCatalog(service)}
                    style={{
                      width: 112,
                      padding: 10,
                      borderRadius: 12,
                      backgroundColor: selected ? colors.primarySoft : colors.elevated,
                      borderWidth: 1.5,
                      borderColor: selected ? colors.primary : 'transparent',
                      alignItems: 'center',
                      gap: 6,
                    }}>
                    <ServiceAvatar
                      name={service.name}
                      brandColor={service.brandColor}
                      categoryId={service.categoryId}
                      size={36}
                    />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: selected ? colors.primary : colors.text,
                      }}>
                      {service.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Card>
      ) : null}

      {/* Main Details Card */}
      <Card padding={16}>
        <View style={{ gap: 14 }}>
          <Controller
            control={control}
            name="serviceName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Subscription / service name"
                placeholder="e.g. Netflix, Gym Membership"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.serviceName?.message}
              />
            )}
          />

          {/* Category */}
          <Controller
            control={control}
            name="categoryId"
            render={({ field: { value, onChange } }) => (
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
                  Category
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map((cat) => {
                    const selected = value === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => onChange(cat.id)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: selected ? cat.color : colors.border,
                          backgroundColor: selected ? `${cat.color}18` : colors.card,
                        }}>
                        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: cat.color }} />
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '600',
                            color: selected ? colors.text : colors.textSecondary,
                          }}>
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          />

          {/* Amount + Currency */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 2 }}>
              <Controller
                control={control}
                name="amountText"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={isTrial ? 'Post-trial price' : 'Amount'}
                    placeholder="649"
                    keyboardType="decimal-pad"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.amountText?.message}
                  />
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="currency"
                render={({ field: { value, onChange } }) => (
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
                      Currency
                    </Text>
                    <Pressable
                      onPress={() => {
                        const idx = CURRENCY_OPTIONS.findIndex((c) => c.code === value);
                        const next = CURRENCY_OPTIONS[(idx + 1) % CURRENCY_OPTIONS.length];
                        onChange(next.code);
                      }}
                      style={{
                        height: 48,
                        borderRadius: 12,
                        borderWidth: 1.5,
                        borderColor: colors.border,
                        backgroundColor: colors.card,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                        {value}
                      </Text>
                    </Pressable>
                  </View>
                )}
              />
            </View>
          </View>

          {/* Billing Frequency */}
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
              Billing frequency
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {FREQUENCIES.map((freq) => {
                const selected = frequency === freq.key;
                return (
                  <Pressable
                    key={freq.key}
                    onPress={() => handleFrequencyChange(freq.key)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.primarySoft : colors.card,
                    }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: selected ? colors.primary : colors.textSecondary,
                      }}>
                      {freq.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Custom Interval */}
          {frequency === 'custom' ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Controller
                  control={control}
                  name="customEveryText"
                  render={({ field: { onChange, value } }) => (
                    <Input
                      label="Repeat every"
                      keyboardType="number-pad"
                      value={value}
                      onChangeText={onChange}
                    />
                  )}
                />
              </View>
              <View style={{ flex: 2, flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {CUSTOM_UNITS.map((u) => {
                  const active = customUnit === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => setValue('customUnit', u)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 12,
                        borderRadius: 10,
                        backgroundColor: active ? colors.primarySoft : colors.elevated,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                      }}>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: active ? colors.primary : colors.textSecondary,
                        }}>
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Free Trial Switch */}
          <Controller
            control={control}
            name="isTrial"
            render={({ field: { value, onChange } }) => (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: colors.elevated,
                }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                    Free trial active
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    Track trial end date before paid billing starts
                  </Text>
                </View>
                <Switch
                  value={value}
                  onValueChange={onChange}
                  trackColor={{ false: colors.border, true: colors.primary }}
                />
              </View>
            )}
          />

          {/* Dates */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name="startDate"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Start date"
                    placeholder="YYYY-MM-DD"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={errors.startDate?.message}
                  />
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Controller
                control={control}
                name={isTrial ? 'trialEndDate' : 'nextPaymentDate'}
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={isTrial ? 'Trial end date' : 'Next renewal'}
                    placeholder="YYYY-MM-DD"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={
                      isTrial ? errors.trialEndDate?.message : errors.nextPaymentDate?.message
                    }
                  />
                )}
              />
            </View>
          </View>

          <Controller
            control={control}
            name="paymentMethodLabel"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Payment method label (optional)"
                placeholder="e.g. HDFC Card ••4821, UPI Autopay"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                helperText="Label only — never enter card numbers, CVV, or UPI PINs."
              />
            )}
          />

          <Controller
            control={control}
            name="notes"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Notes (optional)"
                placeholder="Plan tier, sharing details, or cancellation link reminder"
                multiline
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            )}
          />
        </View>
      </Card>

      {/* Reminder Preferences */}
      <Card padding={16}>
        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
            Renewal reminders
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {REMINDER_DAY_OPTIONS.map((opt) => {
              const active = enabledDays.includes(opt.days);
              return (
                <Pressable
                  key={opt.days}
                  onPress={() => toggleReminder(opt.days)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: active ? colors.primarySoft : colors.elevated,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                  }}>
                  {active ? <Check size={14} color={colors.primary} /> : null}
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: active ? colors.primary : colors.textSecondary,
                    }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      <Button
        label={mode === 'create' ? 'Save Subscription' : 'Save Changes'}
        size="lg"
        fullWidth
        loading={submitting}
        disabled={atFreeLimit && !isTrial}
        onPress={handleSubmit(submitForm)}
      />
    </View>
  );
}
