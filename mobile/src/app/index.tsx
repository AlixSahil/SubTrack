import { Redirect } from 'expo-router';

import { useAppStore } from '@/store/appStore';

export default function IndexGate() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const pendingVerificationEmail = useAppStore((s) => s.pendingVerificationEmail);
  const user = useAppStore((s) => s.user);

  if (pendingVerificationEmail) {
    return <Redirect href="/(auth)/verify-email" />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/welcome" />;
  }

  if (user && !user.onboardingCompleted) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(tabs)" />;
}
