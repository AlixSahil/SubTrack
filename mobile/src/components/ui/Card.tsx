import React from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';

import { Shadows } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  elevated?: boolean;
  padding?: number;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  onPress,
  elevated = false,
  padding = 16,
  style,
}: CardProps) {
  const { colors, isDark } = useAppTheme();

  const cardStyle: ViewStyle = {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding,
    ...(isDark ? {} : elevated ? Shadows.elevated : Shadows.card),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          cardStyle,
          { opacity: pressed ? 0.92 : 1 },
          style,
        ]}>
        {children}
      </Pressable>
    );
  }

  return <View style={[cardStyle, style]}>{children}</View>;
}
