import { router } from 'expo-router';
import { MailCheck, RefreshCw } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

export default function VerifyEmailScreen() {
  const { colors } = useAppTheme();
  const pendingEmail = useAppStore((s) => s.pendingVerificationEmail);
  const resendVerificationEmail = useAppStore((s) => s.resendVerificationEmail);
  const verifyPendingEmail = useAppStore((s) => s.verifyPendingEmail);
  const signOut = useAppStore((s) => s.signOut);
  const showToast = useToastStore((s) => s.showToast);

  const [cooldown, setCooldown] = useState(30);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleResend = async () => {
    try {
      await resendVerificationEmail();
      setCooldown(30);
      showToast({
        type: 'info',
        title: 'Verification email sent',
        message: `Check ${pendingEmail ?? 'your inbox'} (and spam folder).`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Resend failed',
        message: err instanceof Error ? err.message : 'Unable to resend verification link.',
      });
    }
  };

  const handleVerifiedContinue = async () => {
    setChecking(true);
    try {
      await verifyPendingEmail();
      showToast({
        type: 'success',
        title: 'Email verified',
        message: 'Let’s finish your quick setup.',
      });
      router.replace('/onboarding');
    } catch (err) {
      showToast({
        type: 'warning',
        title: 'Verification pending',
        message: err instanceof Error ? err.message : 'Confirm your email link first.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleUseDifferentEmail = async () => {
    await signOut();
    router.replace('/(auth)/register');
  };

  return (
    <ScreenContainer>
      <AppHeader title="Verify your email" subtitle="One quick security step" />

      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <Card padding={22} style={{ alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <MailCheck size={30} color={colors.primary} />
          </View>

          <Text style={{ fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
            Check your inbox
          </Text>

          <Text
            style={{
              fontSize: 14,
              lineHeight: 20,
              color: colors.textSecondary,
              textAlign: 'center',
            }}>
            We sent a verification link to{' '}
            <Text style={{ fontWeight: '700', color: colors.text }}>
              {pendingEmail ?? 'your email address'}
            </Text>
            . Confirm it to protect your SubTrack account.
          </Text>

          <View style={{ width: '100%', gap: 10, marginTop: 6 }}>
            <Button
              label="I've verified my email"
              size="lg"
              fullWidth
              loading={checking}
              onPress={handleVerifiedContinue}
            />
            <Button
              label={cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend verification email'}
              variant="outline"
              size="md"
              fullWidth
              disabled={cooldown > 0}
              leftIcon={<RefreshCw size={16} color={colors.text} />}
              onPress={handleResend}
            />
            <Button
              label="Use a different email"
              variant="ghost"
              size="sm"
              fullWidth
              onPress={handleUseDifferentEmail}
            />
          </View>
        </Card>
      </View>
    </ScreenContainer>
  );
}
