import React from 'react';
import { Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';

export default function TermsScreen() {
  const { colors } = useAppTheme();

  return (
    <ScreenContainer>
      <AppHeader title="Terms & Conditions" subtitle="SubTrack Service Terms" showBack />
      <Card padding={18}>
        <View style={{ gap: 14 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            1. Tracking & reminder service only
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            SubTrack is an informational subscription tracking and reminder application. SubTrack
            does not charge you on behalf of third-party services, manage UPI/card mandates, or
            cancel external subscriptions automatically.
          </Text>

          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            2. User responsibility
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            Always verify renewal prices, billing dates, and cancellation deadlines directly with
            the respective merchant before a trial ends or billing cycle renews.
          </Text>

          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            3. Plans & availability
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: colors.textSecondary }}>
            Free accounts support up to 10 active subscriptions. Future premium plans will be
            offered exclusively through Google Play Billing and Apple In-App Purchases.
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}
