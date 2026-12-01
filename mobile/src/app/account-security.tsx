import { Lock, ShieldCheck, Smartphone } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';

export default function AccountSecurityScreen() {
  const { colors } = useAppTheme();
  const user = useAppStore((s) => s.user);
  const isDemoMode = useAppStore((s) => s.isDemoMode);

  return (
    <ScreenContainer>
      <AppHeader
        title="Account security"
        subtitle="Authentication and data protection"
        showBack
      />

      <View style={{ gap: 14 }}>
        <Card padding={16}>
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={20} color={colors.success} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  Authentication provider
                </Text>
              </View>
              <Badge label={isDemoMode ? 'Demo Session' : 'Supabase Ready'} tone="primary" />
            </View>
            <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textSecondary }}>
              Signed in as {user?.email ?? 'Demo account'}. Session tokens are encrypted locally
              with Expo SecureStore and verified server-side via JWT on every API call.
            </Text>
          </View>
        </Card>

        <Card padding={16}>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Lock size={17} color={colors.primary} />
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                What SubTrack never collects
              </Text>
            </View>
            <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
              • Never stores card numbers, CVVs, banking passwords, or UPI PINs.{'\n'}
              • Never initiates charges or cancels third-party merchant subscriptions.{'\n'}
              • Never shares your subscription list with external users or advertisers.
            </Text>
          </View>
        </Card>

        <Card padding={16}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Smartphone size={18} color={colors.textMuted} />
            <Text style={{ flex: 1, fontSize: 13, color: colors.textSecondary }}>
              Need to delete your data? Use Delete Account in Settings to permanently erase your
              records and device tokens.
            </Text>
          </View>
        </Card>
      </View>
    </ScreenContainer>
  );
}
