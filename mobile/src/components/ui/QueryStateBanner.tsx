import { router } from 'expo-router';
import { RefreshCw, WifiOff } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';

interface QueryStateBannerProps {
  message: string;
  isUnauthorized?: boolean;
  onRetry: () => void;
}

export function QueryStateBanner({
  message,
  isUnauthorized = false,
  onRetry,
}: QueryStateBannerProps) {
  const { colors } = useAppTheme();
  const signOut = useAppStore((s) => s.signOut);

  const handleReauth = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  return (
    <Card padding={16} style={{ backgroundColor: colors.dangerSoft, borderColor: `${colors.danger}40` }}>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <WifiOff size={18} color={colors.danger} />
          <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.text }}>
            {message}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            label="Retry"
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw size={14} color={colors.text} />}
            onPress={onRetry}
          />
          {isUnauthorized ? (
            <Button label="Sign In Again" size="sm" onPress={handleReauth} />
          ) : null}
        </View>
      </View>
    </Card>
  );
}
