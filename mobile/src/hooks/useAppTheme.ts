import { useColorScheme } from 'react-native';

import { Palette, ThemeColors } from '@/constants/theme';
import { useAppStore } from '@/store/appStore';

export function useAppTheme(): {
  scheme: 'light' | 'dark';
  isDark: boolean;
  colors: ThemeColors;
} {
  const systemScheme = useColorScheme();
  const themeMode = useAppStore((s) => s.themeMode);

  const resolved: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  return {
    scheme: resolved,
    isDark: resolved === 'dark',
    colors: Palette[resolved],
  };
}
