import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

export const Palette = {
  light: {
    primary: '#4F46E5',
    primaryHover: '#4338CA',
    primarySoft: '#EEF2FF',
    secondary: '#3B82F6',
    secondarySoft: '#EFF6FF',
    background: '#F8FAFC',
    card: '#FFFFFF',
    elevated: '#F1F5F9',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    border: '#E2E8F0',
    borderSubtle: '#F1F5F9',
    success: '#10B981',
    successSoft: '#ECFDF5',
    warning: '#F59E0B',
    warningSoft: '#FFFBEB',
    danger: '#EF4444',
    dangerSoft: '#FEF2F2',
    tabBar: '#FFFFFF',
    tabInactive: '#94A3B8',
    overlay: 'rgba(15, 23, 42, 0.45)',
  },
  dark: {
    primary: '#6366F1',
    primaryHover: '#818CF8',
    primarySoft: 'rgba(99, 102, 241, 0.16)',
    secondary: '#60A5FA',
    secondarySoft: 'rgba(96, 165, 250, 0.15)',
    background: '#0B0F17',
    card: '#131924',
    elevated: '#1A2232',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    border: '#1E293B',
    borderSubtle: '#172030',
    success: '#34D399',
    successSoft: 'rgba(16, 185, 129, 0.14)',
    warning: '#FBBF24',
    warningSoft: 'rgba(245, 158, 11, 0.15)',
    danger: '#F87171',
    dangerSoft: 'rgba(239, 68, 68, 0.15)',
    tabBar: '#101622',
    tabInactive: '#64748B',
    overlay: 'rgba(0, 0, 0, 0.65)',
  },
} as const;

export const Colors = {
  light: {
    ...Palette.light,
    backgroundElement: Palette.light.elevated,
    backgroundSelected: Palette.light.primarySoft,
  },
  dark: {
    ...Palette.dark,
    backgroundElement: Palette.dark.elevated,
    backgroundSelected: Palette.dark.primarySoft,
  },
} as const;

export type ThemeColors = (typeof Palette)['light'] | (typeof Palette)['dark'];

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 9999,
} as const;

export const Shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    android: {
      elevation: 2,
    },
    default: {
      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
    },
  }),
  elevated: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 16,
    },
    android: {
      elevation: 5,
    },
    default: {
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
    },
  }),
};

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    mono: 'ui-monospace',
  },
  android: {
    sans: 'sans-serif',
    mono: 'monospace',
  },
  default: {
    sans: 'var(--font-display)',
    mono: 'var(--font-mono)',
  },
});

export const CategoryColors: Record<string, string> = {
  entertainment: '#6366F1',
  music: '#10B981',
  productivity: '#3B82F6',
  cloud_storage: '#0EA5E9',
  ai_tools: '#8B5CF6',
  fitness: '#F59E0B',
  education: '#14B8A6',
  utilities: '#64748B',
  other: '#EC4899',
};

export const BottomTabInset = Platform.select({ ios: 64, android: 72, default: 72 });
export const MaxContentWidth = 680;
