import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ToastHost } from '@/components/ui/ToastHost';
import { Palette } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  addNotificationResponseListener,
  configureNotificationHandler,
  registerForPushNotificationsAsync,
} from '@/services/pushNotifications';
import { authApi, notificationsApi } from '@/services/subtrackApi';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabase';
import { useAppStore } from '@/store/appStore';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if already hidden on web
});

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 30_000,
          },
        },
      }),
  );

  const hydrate = useAppStore((s) => s.hydrate);
  const hydrated = useAppStore((s) => s.hydrated);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const user = useAppStore((s) => s.user);
  const setAuthenticatedUser = useAppStore((s) => s.setAuthenticatedUser);
  const { scheme, isDark } = useAppTheme();
  const syncedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    configureNotificationHandler();
    const unsubscribeTap = addNotificationResponseListener((subscriptionId) => {
      router.push(`/subscription/${subscriptionId}`);
    });
    return () => {
      unsubscribeTap();
    };
  }, []);

  useEffect(() => {
    void hydrate().finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated || !isAuthenticated || isDemoMode || !user?.notificationsEnabled) {
      return;
    }
    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;

    void registerForPushNotificationsAsync().then((outcome) => {
      if (outcome.status === 'granted') {
        void notificationsApi
          .registerDevice({
            pushToken: outcome.pushToken,
            platform: outcome.platform,
            deviceName: outcome.deviceName,
            timezone: outcome.timezone,
          })
          .catch(() => undefined);
      }
    });
  }, [hydrated, isAuthenticated, isDemoMode, user?.id, user?.notificationsEnabled]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = getSupabaseClient();
    const appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        void supabase.auth.startAutoRefresh();
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (useAppStore.getState().isDemoMode) return;
      if (event === 'SIGNED_OUT' || !session) {
        queryClient.clear();
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        void authApi
          .getMe()
          .then((profile) => setAuthenticatedUser(profile))
          .catch(() => undefined);
      }
    });

    return () => {
      appStateSub.remove();
      authListener.subscription.unsubscribe();
    };
  }, [queryClient, setAuthenticatedUser]);

  if (!hydrated) {
    return null;
  }

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: Palette.dark.background,
          card: Palette.dark.card,
          text: Palette.dark.text,
          border: Palette.dark.border,
          primary: Palette.dark.primary,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: Palette.light.background,
          card: Palette.light.card,
          text: Palette.light.text,
          border: Palette.light.border,
          primary: Palette.light.primary,
        },
      };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navTheme}>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="subscription/new"
              options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="subscription/[id]/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="subscription/[id]/edit"
              options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="budget" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="ai-assistant" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen
              name="notifications-settings"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen name="account-security" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="legal/privacy" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="legal/terms" options={{ animation: 'slide_from_right' }} />
          </Stack>
          <ToastHost />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
