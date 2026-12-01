import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { AlertTriangle, Lock, Mail } from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform, Pressable, Text, View } from 'react-native';
import { z } from 'zod';

import { AppHeader } from '@/components/ui/AppHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { isSupabaseConfigured } from '@/services/supabase';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { colors } = useAppTheme();
  const signInWithEmail = useAppStore((s) => s.signInWithEmail);
  const signInWithProvider = useAppStore((s) => s.signInWithProvider);
  const showToast = useToastStore((s) => s.showToast);
  const [submitting, setSubmitting] = useState(false);

  const supabaseReady = isSupabaseConfigured();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginForm) => {
    setSubmitting(true);
    try {
      await signInWithEmail(data.email, data.password);
      showToast({ type: 'success', title: 'Signed in', message: `Welcome back, ${data.email}` });
      router.replace('/');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Sign in failed',
        message: err instanceof Error ? err.message : 'Check your credentials and retry.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setSubmitting(true);
    try {
      await signInWithProvider(provider);
      showToast({
        type: 'success',
        title: `Signed in with ${provider === 'google' ? 'Google' : 'Apple'}`,
      });
      router.replace('/');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'OAuth sign-in unavailable',
        message: err instanceof Error ? err.message : 'Unable to complete sign-in.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <AppHeader title="Welcome back" subtitle="Sign in to sync your subscriptions" showBack />

      <View style={{ gap: 18, paddingTop: 6 }}>
        {!supabaseReady ? (
          <Card padding={14} style={{ backgroundColor: colors.warningSoft, borderColor: `${colors.warning}50` }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <AlertTriangle size={18} color={colors.warning} style={{ marginTop: 2 }} />
              <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: colors.text }}>
                Supabase Auth env vars are not configured in mobile/.env yet. Add
                EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY to sign in against your
                backend, or preview offline in Demo Mode from the Welcome screen.
              </Text>
            </View>
          </Card>
        ) : null}

        <Card padding={18}>
          <View style={{ gap: 14 }}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Email address"
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.email?.message}
                  leftIcon={<Mail size={18} color={colors.textMuted} />}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Password"
                  placeholder="Enter your password"
                  isPassword
                  autoCapitalize="none"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.password?.message}
                  leftIcon={<Lock size={18} color={colors.textMuted} />}
                />
              )}
            />

            <Pressable
              onPress={() => router.push('/(auth)/forgot-password')}
              style={{ alignSelf: 'flex-end' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                Forgot password?
              </Text>
            </Pressable>

            <Button
              label="Sign In"
              size="lg"
              fullWidth
              loading={submitting}
              onPress={handleSubmit(onSubmit)}
            />
          </View>
        </Card>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
            OR CONTINUE WITH
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>

        <View style={{ gap: 10 }}>
          <Button
            label="Continue with Google"
            variant="outline"
            size="lg"
            fullWidth
            disabled={submitting}
            onPress={() => handleOAuth('google')}
          />
          {Platform.OS === 'ios' || Platform.OS === 'web' ? (
            <Button
              label="Continue with Apple"
              variant="outline"
              size="lg"
              fullWidth
              disabled={submitting}
              onPress={() => handleOAuth('apple')}
            />
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 }}>
          <Text style={{ fontSize: 14, color: colors.textSecondary }}>New to SubTrack?</Text>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                Create an account
              </Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </ScreenContainer>
  );
}
