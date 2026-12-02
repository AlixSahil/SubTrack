import { Bell, Check, RefreshCw, Smartphone, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, Pressable, Switch, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { REMINDER_DAY_OPTIONS } from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useNotificationPreferences,
  useWorkspaceData,
  useWorkspaceMutations,
} from '@/hooks/useSubTrackData';
import { getDeviceTimeZone, registerForPushNotificationsAsync } from '@/services/pushNotifications';
import { useToastStore } from '@/store/toastStore';

export default function NotificationsSettingsScreen() {
  const { colors } = useAppTheme();
  const { isDemoMode, user } = useWorkspaceData();
  const prefs = useNotificationPreferences();
  const {
    updateNotificationPreferences,
    registerPushDevice,
    removePushDevice,
  } = useWorkspaceMutations();
  const showToast = useToastStore((s) => s.showToast);
  const [syncingDevice, setSyncingDevice] = useState(false);

  const enabled = prefs.notificationsEnabled;
  const selectedDays = prefs.defaultReminderDays;
  const activeTimezone = prefs.timezone || user?.timezone || getDeviceTimeZone();

  const handleRegisterCurrentDevice = async (quiet = false): Promise<boolean> => {
    setSyncingDevice(true);
    try {
      const outcome = await registerForPushNotificationsAsync();
      if (outcome.status === 'granted') {
        if (!isDemoMode) {
          await registerPushDevice.mutateAsync({
            pushToken: outcome.pushToken,
            platform: outcome.platform,
            deviceName: outcome.deviceName,
            timezone: outcome.timezone,
          });
        }
        if (!quiet) {
          showToast({
            type: 'success',
            title: 'Push device synced',
            message: `${outcome.deviceName} registered for ${outcome.timezone} alerts.`,
          });
        }
        return true;
      }

      if (!quiet) {
        showToast({
          type: outcome.status === 'denied' ? 'warning' : 'info',
          title: outcome.status === 'denied' ? 'Permission denied' : 'Device notice',
          message: outcome.reason,
        });
      }
      return outcome.status !== 'denied';
    } catch (err) {
      if (!quiet) {
        showToast({
          type: 'error',
          title: 'Sync failed',
          message: err instanceof Error ? err.message : 'Could not register push device.',
        });
      }
      return false;
    } finally {
      setSyncingDevice(false);
    }
  };

  const handleToggleMaster = async (next: boolean) => {
    if (next) {
      const allowedOrFallback = await handleRegisterCurrentDevice(true);
      if (!allowedOrFallback) {
        showToast({
          type: 'warning',
          title: 'Permission denied',
          message: 'Enable notifications in your device settings to receive push reminders.',
        });
        return;
      }
    }

    try {
      await updateNotificationPreferences.mutateAsync({
        notificationsEnabled: next,
        timezone: activeTimezone,
      });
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

  const toggleDay = async (day: number) => {
    const exists = selectedDays.includes(day);
    const next = exists
      ? selectedDays.filter((d) => d !== day)
      : [...selectedDays, day].sort((a, b) => b - a);
    try {
      await updateNotificationPreferences.mutateAsync({ defaultReminderDays: next });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Schedule update failed',
        message: err instanceof Error ? err.message : 'Unable to update default schedule.',
      });
    }
  };

  const handleRemoveDevice = async (deviceId: string) => {
    try {
      await removePushDevice.mutateAsync(deviceId);
      showToast({ type: 'success', title: 'Device removed' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Remove failed',
        message: err instanceof Error ? err.message : 'Unable to remove device.',
      });
    }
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
                  Timezone: {activeTimezone}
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
                  onPress={() => void toggleDay(opt.days)}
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
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                  Registered devices
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  Sync this device to receive renewal and trial alerts.
                </Text>
              </View>
              <Button
                label="Sync"
                size="sm"
                variant="secondary"
                loading={syncingDevice}
                leftIcon={<RefreshCw size={14} color={colors.text} />}
                onPress={() => void handleRegisterCurrentDevice(false)}
              />
            </View>

            {isDemoMode || prefs.devices.length === 0 ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: colors.elevated,
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <Smartphone size={18} color={colors.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                      Current session ({Platform.OS.toUpperCase()})
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {isDemoMode
                        ? 'Demo mode active — sign in on Android/iOS to sync Expo push tokens'
                        : 'No remote push tokens synced yet. Tap Sync on a physical device.'}
                    </Text>
                  </View>
                </View>
                <Badge label={enabled ? 'Ready' : 'Paused'} tone={enabled ? 'success' : 'neutral'} />
              </View>
            ) : (
              prefs.devices.map((device) => (
                <View
                  key={device.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: colors.elevated,
                    gap: 10,
                  }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <Smartphone size={18} color={colors.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                        {device.deviceName || `${device.platform} Device`}
                      </Text>
                      <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textMuted }}>
                        {device.platform} · {device.timezone}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Badge
                      label={device.isActive && enabled ? 'Active' : 'Paused'}
                      tone={device.isActive && enabled ? 'success' : 'neutral'}
                    />
                    <Pressable
                      onPress={() => void handleRemoveDevice(device.id)}
                      accessibilityLabel="Remove device"
                      style={{ padding: 6 }}>
                      <Trash2 size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        </Card>

        {prefs.logs.length > 0 ? (
          <Card padding={16}>
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                Recent reminder deliveries
              </Text>
              {prefs.logs.slice(0, 4).map((log) => (
                <View
                  key={log.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 6,
                  }}>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    {new Date(log.scheduledAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Text>
                  <Badge
                    label={log.status}
                    tone={
                      log.status === 'SENT'
                        ? 'success'
                        : log.status === 'FAILED'
                          ? 'danger'
                          : 'neutral'
                    }
                  />
                </View>
              ))}
            </View>
          </Card>
        ) : null}
      </View>
    </ScreenContainer>
  );
}
