import * as Localization from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Bell, Check, Globe, ShieldCheck, Wallet } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { CURRENCY_OPTIONS, REMINDER_DAY_OPTIONS } from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Singapore',
  'Asia/Dubai',
];

export default function OnboardingScreen() {
  const { colors } = useAppTheme();
  const user = useAppStore((s) => s.user);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const showToast = useToastStore((s) => s.showToast);

  const detectedTimezone =
    Localization.getCalendars()[0]?.timeZone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    'Asia/Kolkata';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.name ?? '');
  const [currency, setCurrency] = useState(user?.preferredCurrency ?? 'INR');
  const [timezone, setTimezone] = useState(detectedTimezone);
  const [reminderDays, setReminderDays] = useState<number[]>([7, 3, 1, 0]);
  const [budgetText, setBudgetText] = useState('5000');
  const [nameError, setNameError] = useState<string | undefined>();
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [saving, setSaving] = useState(false);

  const timezoneChoices = COMMON_TIMEZONES.includes(detectedTimezone)
    ? COMMON_TIMEZONES
    : [detectedTimezone, ...COMMON_TIMEZONES];

  const toggleReminderDay = (days: number) => {
    setReminderDays((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => b - a),
    );
  };

  const handleNextStep1 = () => {
    if (name.trim().length < 2) {
      setNameError('Please enter your display name (at least 2 characters)');
      return;
    }
    setNameError(undefined);
    setStep(2);
  };

  const handleFinish = async (withNotifications: boolean) => {
    setSaving(true);
    try {
      const parsedBudget = Number(budgetText.replace(/[^0-9.]/g, ''));
      await completeOnboarding({
        name: name.trim(),
        preferredCurrency: currency,
        timezone,
        defaultReminderDays: reminderDays.length > 0 ? reminderDays : [3, 1],
        monthlyBudget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined,
        notificationsEnabled: withNotifications,
      });
      showToast({
        type: 'success',
        title: 'Workspace ready',
        message: 'Add your first subscription to start tracking renewals.',
      });
      router.replace('/(tabs)');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Setup failed',
        message: err instanceof Error ? err.message : 'Unable to save preferences.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (Platform.OS === 'web') {
      setNotificationsEnabled(true);
      await handleFinish(true);
      return;
    }
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      const granted = status === 'granted';
      setNotificationsEnabled(granted);
      if (!granted) {
        showToast({
          type: 'info',
          title: 'Notifications stay optional',
          message: 'You can enable renewal reminders anytime in Settings.',
        });
      }
      await handleFinish(granted);
    } catch {
      await handleFinish(false);
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <AppHeader
        title="Personalize SubTrack"
        subtitle={`Step ${step} of 3`}
        showBack={step > 1}
        onBack={() => setStep((s) => (s === 3 ? 2 : 1))}
      />

      {/* Step progress bar */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
        {[1, 2, 3].map((idx) => (
          <View
            key={idx}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 999,
              backgroundColor: idx <= step ? colors.primary : colors.border,
            }}
          />
        ))}
      </View>

      {step === 1 && (
        <View style={{ gap: 16 }}>
          <Card padding={18}>
            <View style={{ gap: 16 }}>
              <Input
                label="What should we call you?"
                placeholder="Your display name"
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (nameError) setNameError(undefined);
                }}
                error={nameError}
              />

              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
                  Preferred currency
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {CURRENCY_OPTIONS.map((opt) => {
                    const selected = currency === opt.code;
                    return (
                      <Pressable
                        key={opt.code}
                        onPress={() => setCurrency(opt.code)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 9,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primarySoft : colors.card,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}>
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '700',
                            color: selected ? colors.primary : colors.text,
                          }}>
                          {opt.symbol} {opt.code}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Globe size={14} color={colors.textMuted} />
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
                    Timezone (auto-detected)
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {timezoneChoices.map((tz) => {
                    const selected = timezone === tz;
                    return (
                      <Pressable
                        key={tz}
                        onPress={() => setTimezone(tz)}
                        style={{
                          paddingHorizontal: 11,
                          paddingVertical: 7,
                          borderRadius: 9,
                          borderWidth: 1,
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primarySoft : colors.elevated,
                        }}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '600',
                            color: selected ? colors.primary : colors.textSecondary,
                          }}>
                          {tz}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </Card>

          <Button label="Continue" size="lg" fullWidth onPress={handleNextStep1} />
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: 16 }}>
          <Card padding={18}>
            <View style={{ gap: 16 }}>
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Default renewal reminders
                </Text>
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                  Choose when SubTrack should notify you before a renewal or trial end.
                </Text>
                <View style={{ gap: 8, marginTop: 4 }}>
                  {REMINDER_DAY_OPTIONS.map((opt) => {
                    const active = reminderDays.includes(opt.days);
                    return (
                      <Pressable
                        key={opt.days}
                        onPress={() => toggleReminderDay(opt.days)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: 14,
                          paddingVertical: 12,
                          borderRadius: 12,
                          borderWidth: 1.5,
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active ? colors.primarySoft : colors.card,
                        }}>
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: '600',
                            color: active ? colors.primary : colors.text,
                          }}>
                          {opt.label}
                        </Text>
                        <View
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 7,
                            backgroundColor: active ? colors.primary : colors.elevated,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}>
                          {active ? <Check size={14} color="#FFFFFF" /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Input
                label={`Optional monthly subscription budget (${currency})`}
                placeholder="e.g. 5000"
                keyboardType="numeric"
                value={budgetText}
                onChangeText={setBudgetText}
                leftIcon={<Wallet size={18} color={colors.textMuted} />}
                helperText="Leave blank if you want to set a budget later."
              />
            </View>
          </Card>

          <Button label="Continue" size="lg" fullWidth onPress={() => setStep(3)} />
        </View>
      )}

      {step === 3 && (
        <View style={{ gap: 16 }}>
          <Card padding={22} style={{ gap: 14, alignItems: 'center' }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 18,
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Bell size={28} color={colors.primary} />
            </View>
            <Text style={{ fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
              Stay ahead of every renewal
            </Text>
            <Text style={{ fontSize: 14, lineHeight: 21, color: colors.textSecondary, textAlign: 'center' }}>
              Turn on notifications to get timely alerts before trials convert or subscriptions renew.
              Permission is completely optional.
            </Text>

            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                gap: 10,
                padding: 12,
                borderRadius: 12,
                backgroundColor: colors.elevated,
              }}>
              <ShieldCheck size={18} color={colors.success} />
              <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: colors.textSecondary }}>
                SubTrack only tracks plans you add manually. We never access your bank account, UPI
                PIN, or cancel services on your behalf.
              </Text>
            </View>
          </Card>

          <View style={{ gap: 10 }}>
            <Button
              label={notificationsEnabled ? 'Reminders Enabled — Finish' : 'Enable Renewal Reminders'}
              size="lg"
              fullWidth
              loading={saving}
              onPress={handleRequestNotifications}
            />
            <Button
              label="Not Now, Go to Dashboard"
              variant="outline"
              size="lg"
              fullWidth
              disabled={saving}
              onPress={() => handleFinish(false)}
            />
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}
