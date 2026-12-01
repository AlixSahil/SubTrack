import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';

import { SubscriptionForm } from '@/components/subscriptions/SubscriptionForm';
import { AppHeader } from '@/components/ui/AppHeader';
import { Button } from '@/components/ui/Button';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { CreateSubscriptionInput } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

export default function EditSubscriptionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { subscriptions } = useWorkspaceData();
  const subscription = subscriptions.find((item) => item.id === id);
  const { updateSubscription } = useWorkspaceMutations();
  const showToast = useToastStore((s) => s.showToast);

  if (!subscription) {
    return (
      <ScreenContainer>
        <AppHeader title="Edit subscription" showBack />
        <View style={{ paddingTop: 24, gap: 12 }}>
          <Text style={{ fontSize: 15, color: colors.textSecondary }}>
            Subscription not found.
          </Text>
          <Button label="Back" onPress={() => router.back()} />
        </View>
      </ScreenContainer>
    );
  }

  const handleUpdate = async (payload: CreateSubscriptionInput) => {
    try {
      await updateSubscription.mutateAsync({ id: subscription.id, patch: payload });
      showToast({
        type: 'success',
        title: 'Changes saved',
        message: `${payload.serviceName} updated.`,
      });
      router.back();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <AppHeader
        title={`Edit ${subscription.serviceName}`}
        subtitle="Changes update reminders automatically"
        showBack
      />
      <SubscriptionForm
        mode="edit"
        initialValue={subscription}
        submitting={updateSubscription.isPending}
        onSubmit={handleUpdate}
      />
    </ScreenContainer>
  );
}
