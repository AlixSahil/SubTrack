import { zodResolver } from '@hookform/resolvers/zod';
import { Link, router } from 'expo-router';
import { Lock, Mail, User } from 'lucide-react-native';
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
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter at least 2 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterScreen() {
  const { colors } = useAppTheme();
  const signUpWithEmail = useAppStore((s) => s.signUpWithEmail);
  const signInWithProvider = useAppStore((s) => s.signInWithProvider);
  const showToast = useToastStore((s) => s.showToast);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (data: RegisterForm) => {
    setSubmitting(true);
    try {
      const result = await signUpWithEmail(data.name, data.email, data.password);
      if (result.needsVerification) {
        showToast({
          type: 'success',
          title: 'Verification required',
          message: `Confirmation sent to ${data.email}`,
        });
        router.replace('/(auth)/verify-email');
      } else {
        router.replace('/onboarding');
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Registration failed',
        message: err instanceof Error ? err.message : 'Unable to create account.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setSubmitting(true);
    try {
      await signInWithProvider(provider);
      router.replace('/');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'OAuth sign-up unavailable',
        message: err instanceof Error ? err.message : 'Unable to complete sign-up.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <AppHeader
        title="Create account"
        subtitle="Start tracking your recurring bills in seconds"
        showBack
      />

      <View style={{ gap: 18, paddingTop: 4 }}>
        <Card padding={18}>
          <View style={{ gap: 14 }}>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Full name"
                  placeholder="Aarav Mehta"
                  autoCapitalize="words"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                  leftIcon={<User size={18} color={colors.textMuted} />}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Email address"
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

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Password"
                  placeholder="8+ chars, uppercase & number"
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

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Confirm password"
                  placeholder="Re-enter password"
                  isPassword
                  autoCapitalize="none"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.confirmPassword?.message}
                  leftIcon={<Lock size={18} color={colors.textMuted} />}
                />
              )}
            />

            <Button
              label="Create Account"
              size="lg"
              fullWidth
              loading={submitting}
              onPress={handleSubmit(onSubmit)}
            />
          </View>
        </Card>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>OR</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>

        <View style={{ gap: 10 }}>
          <Button
            label="Sign up with Google"
            variant="outline"
            size="lg"
            fullWidth
            disabled={submitting}
            onPress={() => handleOAuth('google')}
          />
          {Platform.OS === 'ios' || Platform.OS === 'web' ? (
            <Button
              label="Sign up with Apple"
              variant="outline"
              size="lg"
              fullWidth
              disabled={submitting}
              onPress={() => handleOAuth('apple')}
            />
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 }}>
          <Text style={{ fontSize: 14, color: colors.textSecondary }}>Already have an account?</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>Sign In</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </ScreenContainer>
  );
}
