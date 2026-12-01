import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Shadows } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { ToastType, useToastStore } from '@/store/toastStore';

export function ToastHost() {
  const toast = useToastStore((s) => s.toast);
  const hideToast = useToastStore((s) => s.hideToast);
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  const iconMap: Record<ToastType, React.ReactNode> = {
    success: <CheckCircle2 size={19} color={colors.success} />,
    error: <AlertCircle size={19} color={colors.danger} />,
    warning: <AlertCircle size={19} color={colors.warning} />,
    info: <Info size={19} color={colors.primary} />,
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: Math.max(insets.top + 8, 16),
        left: 16,
        right: 16,
        alignItems: 'center',
        zIndex: 9999,
      }}>
      <View
        style={[
          Shadows.elevated,
          {
            width: '100%',
            maxWidth: 480,
            backgroundColor: colors.card,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          },
        ]}>
        {iconMap[toast.type]}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>{toast.title}</Text>
          {toast.message ? (
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
              {toast.message}
            </Text>
          ) : null}
        </View>
        <Pressable onPress={hideToast} hitSlop={8} accessibilityLabel="Dismiss notification">
          <X size={16} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}
