import React from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAppTheme } from '@/hooks/useAppTheme';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  const { colors } = useAppTheme();

  return (
    <Card padding={24} style={{ alignItems: 'center', gap: 12 }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 18,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {icon}
      </View>
      <Text
        style={{
          fontSize: 17,
          fontWeight: '700',
          color: colors.text,
          textAlign: 'center',
        }}>
        {title}
      </Text>
      <Text
        style={{
          fontSize: 14,
          lineHeight: 20,
          color: colors.textSecondary,
          textAlign: 'center',
          maxWidth: 300,
        }}>
        {description}
      </Text>
      {(actionLabel && onAction) || (secondaryLabel && onSecondaryAction) ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {actionLabel && onAction ? (
            <Button label={actionLabel} onPress={onAction} size="sm" />
          ) : null}
          {secondaryLabel && onSecondaryAction ? (
            <Button
              label={secondaryLabel}
              onPress={onSecondaryAction}
              variant="outline"
              size="sm"
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}
