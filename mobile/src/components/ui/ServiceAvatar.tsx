import React from 'react';
import { Text, View } from 'react-native';

import { CATEGORY_MAP } from '@/constants/catalog';
import { CategoryId } from '@/types/subscription';

interface ServiceAvatarProps {
  name: string;
  brandColor?: string;
  categoryId?: CategoryId;
  size?: number;
}

export function ServiceAvatar({
  name,
  brandColor,
  categoryId = 'other',
  size = 42,
}: ServiceAvatarProps) {
  const accent = brandColor ?? CATEGORY_MAP[categoryId]?.color ?? '#4F46E5';
  const words = name.trim().split(/\s+/);
  const monogram =
    words.length >= 2
      ? `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        backgroundColor: `${accent}18`,
        borderWidth: 1,
        borderColor: `${accent}35`,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text
        style={{
          fontSize: Math.round(size * 0.36),
          fontWeight: '700',
          color: accent,
          letterSpacing: -0.3,
        }}>
        {monogram}
      </Text>
    </View>
  );
}
