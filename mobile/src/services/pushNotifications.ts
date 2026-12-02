import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { getCalendars } from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export type PushRegistrationOutcome =
  | {
      status: 'granted';
      pushToken: string;
      platform: 'ANDROID' | 'IOS';
      deviceName: string;
      timezone: string;
    }
  | {
      status: 'denied' | 'simulator' | 'unsupported' | 'error';
      reason: string;
    };

let handlerConfigured = false;

/**
 * Configures foreground notification behavior safely across native and web runtimes.
 */
export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function getDeviceTimeZone(): string {
  try {
    const calendarTz = getCalendars?.()?.[0]?.timeZone;
    if (calendarTz) return calendarTz;
    const intlTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return intlTz || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/**
 * Requests OS push permissions (Android 13+ / iOS) and retrieves the Expo Push Token.
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationOutcome> {
  if (Platform.OS === 'web') {
    return {
      status: 'unsupported',
      reason: 'Push notifications require the iOS or Android mobile app.',
    };
  }

  if (!Device.isDevice) {
    return {
      status: 'simulator',
      reason: 'A physical Android or iOS device is required to receive Expo push notifications.',
    };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('renewals', {
        name: 'Renewal Reminders',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#4F46E5',
      });
    }

    const existingPerms = await Notifications.getPermissionsAsync();
    let finalStatus = existingPerms.status;

    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') {
      return {
        status: 'denied',
        reason: 'Notification permission was denied in system settings.',
      };
    }

    const extraConfig = Constants.expoConfig?.extra as
      | { eas?: { projectId?: string } }
      | undefined;
    const projectId = extraConfig?.eas?.projectId ?? Constants.easConfig?.projectId;

    const tokenResult = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    return {
      status: 'granted',
      pushToken: tokenResult.data,
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      deviceName: Device.modelName ?? (Platform.OS === 'ios' ? 'iPhone' : 'Android Device'),
      timezone: getDeviceTimeZone(),
    };
  } catch (err) {
    return {
      status: 'error',
      reason: err instanceof Error ? err.message : 'Unable to register Expo push token.',
    };
  }
}

export function addNotificationResponseListener(
  onOpenSubscription: (subscriptionId: string) => void,
): () => void {
  if (Platform.OS === 'web' || typeof Notifications.addNotificationResponseReceivedListener !== 'function') {
    return () => undefined;
  }

  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response?.notification?.request?.content?.data as
      | Record<string, unknown>
      | undefined;
    const subscriptionId =
      typeof data?.subscriptionId === 'string' ? data.subscriptionId : null;
    if (subscriptionId) {
      onOpenSubscription(subscriptionId);
    }
  });

  return () => sub.remove();
}
