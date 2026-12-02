import { router } from 'expo-router';
import {
  Bell,
  ChevronRight,
  Cloud,
  Download,
  FileText,
  Globe,
  HelpCircle,
  Info,
  LogOut,
  Moon,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AppModal, BottomSheet } from '@/components/ui/ModalSheet';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { CURRENCY_OPTIONS } from '@/constants/catalog';
import { ThemeMode } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { exportApi } from '@/services/subtrackApi';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';
import {
  buildLocalPaymentsCsv,
  buildLocalSubscriptionsCsv,
  shareOrDownloadCsv,
} from '@/utils/csvExport';

export default function SettingsScreen() {
  const { colors } = useAppTheme();
  const { user, isDemoMode, subscriptions, paymentHistory, budget } = useWorkspaceData();
  const { updateProfile, updateBudget } = useWorkspaceMutations();
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const loadDemoData = useAppStore((s) => s.loadDemoData);
  const clearDemoData = useAppStore((s) => s.clearDemoData);
  const signOut = useAppStore((s) => s.signOut);
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const showToast = useToastStore((s) => s.showToast);

  const [currencySheetOpen, setCurrencySheetOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  const activeCount = subscriptions.filter((s) => s.status === 'active' && !s.isTrial).length;

  const handleExport = async (kind: 'subscriptions' | 'payments') => {
    try {
      const csvText = isDemoMode
        ? kind === 'subscriptions'
          ? buildLocalSubscriptionsCsv(subscriptions)
          : buildLocalPaymentsCsv(paymentHistory, subscriptions)
        : kind === 'subscriptions'
          ? await exportApi.exportSubscriptionsCsv()
          : await exportApi.exportPaymentsCsv();

      const filename =
        kind === 'subscriptions'
          ? 'subtrack-subscriptions.csv'
          : 'subtrack-payments.csv';

      await shareOrDownloadCsv(filename, csvText);
      showToast({
        type: 'success',
        title: `${kind === 'subscriptions' ? 'Subscriptions' : 'Payments'} CSV exported`,
        message: `Prepared ${filename}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Export failed',
        message: err instanceof Error ? err.message : 'Unable to export CSV file.',
      });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    showToast({ type: 'info', title: 'Signed out' });
    router.replace('/(auth)/welcome');
  };

  const handleDeleteAccount = async () => {
    setDeleteModalOpen(false);
    try {
      await deleteAccount();
      showToast({
        type: 'success',
        title: 'Account data cleared',
        message: 'Account credentials and subscription history have been removed.',
      });
      router.replace('/(auth)/welcome');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Account deletion failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const renderRow = (
    icon: React.ReactNode,
    title: string,
    subtitle: string | undefined,
    onPress: () => void,
    danger = false,
  ) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        opacity: pressed ? 0.75 : 1,
        gap: 12,
      })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: danger ? colors.dangerSoft : colors.elevated,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {icon}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: danger ? colors.danger : colors.text }}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textSecondary, marginTop: 1 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <ChevronRight size={17} color={colors.textMuted} />
    </Pressable>
  );

  return (
    <ScreenContainer>
      <View style={{ gap: 16, paddingTop: 10 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', letterSpacing: -0.5, color: colors.text }}>
          Settings
        </Text>

        {/* Profile & Freemium Plan Card */}
        <Card padding={16}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#FFFFFF' }}>
                  {(user?.name ?? 'S')[0]?.toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {user?.name ?? 'SubTrack Member'}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textSecondary }}>
                  {user?.email ?? 'Not signed in'}
                </Text>
              </View>
            </View>
            <Pressable onPress={() => setPlanModalOpen(true)}>
              <Badge
                label={user?.planTier === 'premium' ? 'Premium' : `Free (${activeCount}/10)`}
                tone="primary"
              />
            </Pressable>
          </View>
        </Card>

        {/* Appearance Switcher */}
        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>
              APPEARANCE
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  { key: 'light', label: 'Light', icon: <Sun size={15} color={themeMode === 'light' ? '#FFFFFF' : colors.textSecondary} /> },
                  { key: 'dark', label: 'Dark', icon: <Moon size={15} color={themeMode === 'dark' ? '#FFFFFF' : colors.textSecondary} /> },
                  { key: 'system', label: 'System', icon: <Smartphone size={15} color={themeMode === 'system' ? '#FFFFFF' : colors.textSecondary} /> },
                ] as { key: ThemeMode; label: string; icon: React.ReactNode }[]
              ).map((opt) => {
                const active = themeMode === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setThemeMode(opt.key)}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      paddingVertical: 10,
                      borderRadius: 10,
                      backgroundColor: active ? colors.primary : colors.elevated,
                    }}>
                    {opt.icon}
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '600',
                        color: active ? '#FFFFFF' : colors.textSecondary,
                      }}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Card>

        {/* Preferences */}
        <Card padding={16}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 4 }}>
            PREFERENCES
          </Text>
          {renderRow(
            <Globe size={18} color={colors.primary} />,
            'Preferred currency',
            user?.preferredCurrency ?? 'INR',
            () => setCurrencySheetOpen(true),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Bell size={18} color={colors.secondary} />,
            'Notifications & reminders',
            user?.notificationsEnabled ? 'Enabled for renewals' : 'Configure schedule & devices',
            () => router.push('/notifications-settings'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Wallet size={18} color={colors.warning} />,
            'Monthly budget',
            budget.monthlyLimit > 0
              ? `${budget.currency} ${budget.monthlyLimit} (${budget.warningThresholdPct}% / ${budget.criticalThresholdPct}%)`
              : `Thresholds at ${budget.warningThresholdPct}% & ${budget.criticalThresholdPct}%`,
            () => router.push('/budget'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Sparkles size={18} color={colors.primary} />,
            'SubTrack AI Assistant',
            'Ask questions about your tracked plans',
            () => router.push('/ai-assistant'),
          )}
        </Card>

        {/* Data & Export */}
        <Card padding={16}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 4 }}>
            DATA & BACKUP
          </Text>
          {renderRow(
            <Download size={18} color={colors.success} />,
            'Export subscriptions (CSV)',
            `${subscriptions.length} subscriptions tracked`,
            () => void handleExport('subscriptions'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Download size={18} color={colors.secondary} />,
            'Export payment history (CSV)',
            'Download confirmed & skipped renewals',
            () => void handleExport('payments'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Cloud size={18} color={colors.textMuted} />,
            'Cloud sync & restore',
            isDemoMode ? 'Demo workspace (local)' : 'Synced with NestJS + PostgreSQL',
            () =>
              showToast({
                type: 'info',
                title: 'Sync status',
                message: isDemoMode
                  ? 'Demo mode stores state locally only.'
                  : 'Your subscriptions, budgets, and history sync with your SubTrack cloud account.',
              }),
          )}
        </Card>

        {/* Security & Legal */}
        <Card padding={16}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 4 }}>
            SECURITY & LEGAL
          </Text>
          {renderRow(
            <Shield size={18} color={colors.primary} />,
            'Account security',
            'Supabase Auth, sessions & privacy controls',
            () => router.push('/account-security'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <FileText size={18} color={colors.textSecondary} />,
            'Privacy Policy',
            'How your data is protected and deleted',
            () => router.push('/legal/privacy'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <FileText size={18} color={colors.textSecondary} />,
            'Terms & Conditions',
            'Tracking & reminder product scope',
            () => router.push('/legal/terms'),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <HelpCircle size={18} color={colors.textSecondary} />,
            'Help & support',
            'support@subtrack.app',
            () =>
              showToast({
                type: 'info',
                title: 'Support contact',
                message: 'Reach us anytime at support@subtrack.app',
              }),
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Info size={18} color={colors.textSecondary} />,
            'About SubTrack',
            'Version 1.0.0',
            () => setAboutModalOpen(true),
          )}
        </Card>

        {/* Dev / Demo Mode Controls */}
        {__DEV__ || isDemoMode ? (
          <Card padding={16}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 10 }}>
              DEVELOPMENT / DEMO DATA
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button
                label="Load Demo Data"
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
                onPress={() => {
                  loadDemoData();
                  showToast({ type: 'success', title: 'Demo subscriptions loaded' });
                }}
              />
              <Button
                label="Empty State"
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
                onPress={() => {
                  clearDemoData();
                  showToast({ type: 'info', title: 'Subscriptions cleared for empty-state check' });
                }}
              />
            </View>
          </Card>
        ) : null}

        {/* Account Actions */}
        <Card padding={16}>
          {renderRow(
            <LogOut size={18} color={colors.textSecondary} />,
            'Sign out',
            'End session on this device',
            handleSignOut,
          )}
          <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />
          {renderRow(
            <Trash2 size={18} color={colors.danger} />,
            'Delete account',
            'Permanently remove account and subscription history',
            () => setDeleteModalOpen(true),
            true,
          )}
        </Card>
      </View>

      {/* Currency Sheet */}
      <BottomSheet
        visible={currencySheetOpen}
        onClose={() => setCurrencySheetOpen(false)}
        title="Preferred currency"
        subtitle="Used for dashboard totals and new subscriptions">
        <View style={{ gap: 8 }}>
          {CURRENCY_OPTIONS.map((opt) => {
            const selected = (user?.preferredCurrency ?? 'INR') === opt.code;
            return (
              <Pressable
                key={opt.code}
                onPress={async () => {
                  try {
                    await updateProfile.mutateAsync({ preferredCurrency: opt.code });
                    await updateBudget.mutateAsync({ ...budget, currency: opt.code });
                    setCurrencySheetOpen(false);
                    showToast({ type: 'success', title: `Currency set to ${opt.code}` });
                  } catch (err) {
                    showToast({
                      type: 'error',
                      title: 'Update failed',
                      message: err instanceof Error ? err.message : 'Unable to save currency.',
                    });
                  }
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 13,
                  borderRadius: 12,
                  backgroundColor: selected ? colors.primarySoft : colors.elevated,
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : 'transparent',
                }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                  {opt.symbol} {opt.name}
                </Text>
                <Badge label={opt.code} tone={selected ? 'primary' : 'neutral'} />
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      {/* Delete Account Modal */}
      <AppModal
        visible={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete SubTrack account?"
        subtitle="This removes your personal profile, subscriptions, payment logs, and device reminder tokens.">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            label="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setDeleteModalOpen(false)}
          />
          <Button
            label="Delete Forever"
            variant="danger"
            style={{ flex: 1 }}
            onPress={handleDeleteAccount}
          />
        </View>
      </AppModal>

      {/* About Modal */}
      <AppModal
        visible={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        title="About SubTrack"
        subtitle="Version 1.0.0 — Your subscriptions. Your money. Your control.">
        <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textSecondary }}>
          SubTrack helps you monitor recurring subscriptions, free trials, budgets, and renewal
          reminders in one organized place. SubTrack does not initiate payments or automatically
          cancel external merchant subscriptions.
        </Text>
        <Button label="Close" onPress={() => setAboutModalOpen(false)} fullWidth />
      </AppModal>

      {/* Plan & Entitlements Modal */}
      <AppModal
        visible={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={user?.planTier === 'premium' ? 'SubTrack Premium' : 'SubTrack Free Plan'}
        subtitle={
          user?.planTier === 'premium'
            ? 'Unlimited subscriptions, budgets, and AI insights unlocked.'
            : `${activeCount} of 10 active paid subscriptions used on Free tier.`
        }>
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textSecondary }}>
            Free accounts include up to 10 active paid subscriptions, unlimited free trials,
            timezone-aware push reminders, monthly budgets, CSV exports, and SubTrack AI queries.
          </Text>
          <Text style={{ fontSize: 12, lineHeight: 18, color: colors.textMuted }}>
            In-app billing via RevenueCat entitlements activates on App Store / Play Store release builds.
          </Text>
        </View>
        <Button label="Done" onPress={() => setPlanModalOpen(false)} fullWidth />
      </AppModal>
    </ScreenContainer>
  );
}
