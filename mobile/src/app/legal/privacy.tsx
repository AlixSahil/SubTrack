import React from 'react';
import { Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';

export default function PrivacyPolicyScreen() {
  const { colors } = useAppTheme();

  return (
    <ScreenContainer>
      <AppHeader title="Privacy Policy" subtitle="Effective December 2026" showBack />
      <Card padding={18}>
        <View style={{ gap: 14 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            1. Data we store
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            SubTrack stores only the profile details (name, email, preferred currency, timezone),
            subscription records, reminder settings, and payment history you explicitly create.
          </Text>

          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            2. Financial credential exclusion
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            SubTrack never requests or stores bank credentials, card CVV codes, or UPI PINs.
            Payment method labels are user-entered text notes only.
          </Text>

          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            3. AI Assistant & data isolation
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            AI assistant queries are strictly scoped to your authenticated user ID on our backend.
            Another user can never access your subscriptions or exports.
          </Text>

          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            4. Account deletion & retention
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            When you delete your account from Settings, your personal profile, subscriptions,
            payment logs, budgets, and push notification tokens are permanently purged or
            anonymized.
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}
