import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { CheckCircle2, Mail } from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { AppHeader } from '@/components/ui/AppHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

type ForgotForm = z.infer<typeof forgotSchema>;

export default function ForgotPasswordScreen() {
  const { colors } = useAppTheme();
  const sendPasswordReset = useAppStore((s) => s.sendPasswordReset);
  const showToast = useToastStore((s) => s.showToast);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotForm) => {
    setSubmitting(true);
    try {
      await sendPasswordReset(data.email);
      setSentTo(data.email);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Reset request failed',
        message: err instanceof Error ? err.message : 'Unable to send recovery email.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <AppHeader
        title="Reset password"
        subtitle="We'll email you a secure recovery link"
        showBack
      />

      {sentTo ? (
        <Card padding={22} style={{ alignItems: 'center', gap: 14, marginTop: 12 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              backgroundColor: colors.successSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <CheckCircle2 size={28} color={colors.success} />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
            Recovery link sent
          </Text>
          <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textSecondary, textAlign: 'center' }}>
            If an account exists for <Text style={{ fontWeight: '700', color: colors.text }}>{sentTo}</Text>,
            you will receive password reset instructions shortly.
          </Text>
          <Button label="Back to Sign In" fullWidth onPress={() => router.replace('/(auth)/login')} />
        </Card>
      ) : (
        <Card padding={18} style={{ marginTop: 8 }}>
          <View style={{ gap: 16 }}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Account email"
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.email?.message}
                  leftIcon={<Mail size={18} color={colors.textMuted} />}
                />
              )}
            />
            <Button
              label="Send Reset Link"
              size="lg"
              fullWidth
              loading={submitting}
              onPress={handleSubmit(onSubmit)}
            />
          </View>
        </Card>
      )}
    </ScreenContainer>
  );
}
