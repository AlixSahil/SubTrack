import React from 'react';
import { Text, View } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { RenewalIndicator } from '@/types/subscription';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  dotColor?: string;
}

export function Badge({ label, tone = 'neutral', dotColor }: BadgeProps) {
  const { colors } = useAppTheme();

  const toneStyles: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: colors.elevated, fg: colors.textSecondary },
    primary: { bg: colors.primarySoft, fg: colors.primary },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
  };

  const palette = toneStyles[tone];

  return (
    <View
      style={{
        backgroundColor: palette.bg,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: 'flex-start',
      }}>
      {dotColor ? (
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: dotColor,
          }}
        />
      ) : null}
      <Text
        style={{
          fontSize: 11,
          fontWeight: '600',
          color: palette.fg,
          letterSpacing: 0.1,
        }}>
        {label}
      </Text>
    </View>
  );
}

export function RenewalStatusBadge({ indicator }: { indicator: RenewalIndicator }) {
  switch (indicator) {
    case 'due_today':
      return <Badge label="Due today" tone="danger" dotColor="#EF4444" />;
    case 'due_soon':
      return <Badge label="Due soon" tone="warning" dotColor="#F59E0B" />;
    case 'trial_ending':
      return <Badge label="Trial ending" tone="primary" dotColor="#6366F1" />;
    case 'active':
      return <Badge label="Active" tone="success" dotColor="#10B981" />;
    case 'paused':
      return <Badge label="Paused" tone="neutral" />;
    case 'cancelled':
      return <Badge label="Cancelled" tone="danger" />;
    case 'archived':
      return <Badge label="Archived" tone="neutral" />;
  }
}
