import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useAppTheme } from '@/hooks/useAppTheme';

interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
}

export function SkeletonBox({ width = '100%', height = 16, radius = 8 }: SkeletonBoxProps) {
  const { colors } = useAppTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.9, { duration: 850 }), -1, true));
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  return (
    <Animated.View
      style={[
        animStyle,
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: colors.elevated,
        },
      ]}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <View style={{ gap: 16, paddingTop: 12 }}>
      <SkeletonBox height={140} radius={16} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <SkeletonBox height={86} radius={16} />
        </View>
        <View style={{ flex: 1 }}>
          <SkeletonBox height={86} radius={16} />
        </View>
      </View>
      <SkeletonBox height={76} radius={16} />
      <SkeletonBox height={76} radius={16} />
    </View>
  );
}
