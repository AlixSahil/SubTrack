import * as Notifications from 'expo-notifications';
import { Bell, Check, Smartphone } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, Switch, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { REMINDER_DAY_OPTIONS } from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { useToastStore } from '@/store/toastStore';

export default function NotificationsSettingsScreen() {
  const { colors } = useAppTheme();
  const { user } = useWorkspaceData();
  const { updateProfile } = useWorkspaceMutations();
  const showToast = useToastStore((s) => s.showToast);

  const enabled = user?.notificationsEnabled ?? false;
  const selectedDays = user?.defaultReminderDays ?? [7, 3, 1, 0];

  const handleToggleMaster = async (next: boolean) => {
    if (next && Platform.OS !== 'web') {
      try {
        const res = await Notifications.requestPermissionsAsync();
        if (res.status !== 'granted') {
          showToast({
            type: 'warning',
            title: 'Permission denied',
            message: 'Enable notifications in your device settings to receive push reminders.',
          });
          return;
        }
      } catch {
        // Continue state update on platforms without native prompt
      }
    }
    try {
      await updateProfile.mutateAsync({ notificationsEnabled: next });
      showToast({
        type: 'success',
        title: next ? 'Renewal reminders enabled' : 'Renewal reminders paused',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Unable to save notification setting.',
      });
    }
  };

  const toggleDay = (day: number) => {
    const exists = selectedDays.includes(day);
    const next = exists
      ? selectedDays.filter((d) => d !== day)
      : [...selectedDays, day].sort((a, b) => b - a);
    void updateProfile.mutateAsync({ defaultReminderDays: next });
  };

  return (
    <ScreenContainer>
      <AppHeader
        title="Notification settings"
        subtitle="Timezone-aware push reminders via BullMQ & Expo"
        showBack
      />

      <View style={{ gap: 16 }}>
        <Card padding={16}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Bell size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Renewal push alerts
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  Timezone: {user?.timezone ?? 'Asia/Kolkata'}
                </Text>
              </View>
            </View>
            <Switch
              value={enabled}
              onValueChange={handleToggleMaster}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
        </Card>

        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
              Default reminder schedule
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Applied automatically when you create new subscriptions.
            </Text>
            {REMINDER_DAY_OPTIONS.map((opt) => {
              const active = selectedDays.includes(opt.days);
              return (
                <Pressable
                  key={opt.days}
                  onPress={() => toggleDay(opt.days)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 13,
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
        </Card>

        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
              Registered devices
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 12,
                borderRadius: 12,
                backgroundColor: colors.elevated,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Smartphone size={18} color={colors.textSecondary} />
                <View>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                    Current device ({Platform.OS.toUpperCase()})
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    Expo Push token sync activates in Phase 4
                  </Text>
                </View>
              </View>
              <Badge label={enabled ? 'Active' : 'Paused'} tone={enabled ? 'success' : 'neutral'} />
            </View>
          </View>
        </Card>
      </View>
    </ScreenContainer>
  );
}
