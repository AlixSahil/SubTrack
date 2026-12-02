import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
import type ReactType from 'react';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

jest.mock('lucide-react-native', () => {
  const mockReact = jest.requireActual<typeof ReactType>('react');
  const { View } = jest.requireActual<{ View: ReactType.ComponentType<Record<string, unknown>> }>(
    'react-native',
  );
  const IconStub = (props: Record<string, unknown>) => mockReact.createElement(View, props);
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return IconStub;
      },
    },
  );
});

jest.mock('react-native-svg', () => {
  const mockReact = jest.requireActual<typeof ReactType>('react');
  const { View } = jest.requireActual<{ View: ReactType.ComponentType<Record<string, unknown>> }>(
    'react-native',
  );
  const SvgStub = (props: Record<string, unknown>) => mockReact.createElement(View, props);
  return new Proxy(
    { __esModule: true, default: SvgStub },
    {
      get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : SvgStub),
    },
  );
});

jest.mock('react-native-safe-area-context', () => {
  const mockReact = jest.requireActual<typeof ReactType>('react');
  const { View } = jest.requireActual<{ View: ReactType.ComponentType<Record<string, unknown>> }>(
    'react-native',
  );
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  return {
    SafeAreaProvider: ({ children }: { children: ReactType.ReactNode }) => children,
    SafeAreaView: ({ children, ...props }: { children: ReactType.ReactNode }) =>
      mockReact.createElement(View, props, children),
    useSafeAreaInsets: () => insets,
  };
});

jest.mock('react-native-reanimated', () => {
  const { Pressable, View } = jest.requireActual<{
    Pressable: ReactType.ComponentType<unknown>;
    View: ReactType.ComponentType<unknown>;
  }>('react-native');
  return {
    __esModule: true,
    default: {
      View,
      createAnimatedComponent: (Comp: ReactType.ComponentType<unknown>) => Comp ?? Pressable,
    },
    useSharedValue: (initial: unknown) => ({
      value: initial,
      get: () => initial,
      set: jest.fn(),
    }),
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    withSpring: (v: unknown) => v,
    withTiming: (v: unknown) => v,
    withRepeat: (v: unknown) => v,
  };
});

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageTag: 'en-IN', currencyCode: 'INR' }]),
  getCalendars: jest.fn(() => [{ timeZone: 'Asia/Kolkata' }]),
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  setNotificationChannelAsync: jest.fn(async () => null),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test-token]' })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  setNotificationHandler: jest.fn(),
}));

jest.mock('expo-device', () => ({
  isDevice: false,
  modelName: 'Test Simulator',
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: { extra: {} },
    easConfig: {},
  },
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(async () => ({ type: 'dismiss' })),
}));
