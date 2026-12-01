import { router } from 'expo-router';
import React from 'react';

import { SubscriptionForm } from '@/components/subscriptions/SubscriptionForm';
import { AppHeader } from '@/components/ui/AppHeader';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { CreateSubscriptionInput } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

export default function NewSubscriptionScreen() {
  const { user, subscriptions } = useWorkspaceData();
  const { createSubscription } = useWorkspaceMutations();
  const showToast = useToastStore((s) => s.showToast);

  const activeCount = subscriptions.filter((s) => s.status === 'active' && !s.isTrial).length;

  const handleCreate = async (payload: CreateSubscriptionInput) => {
    try {
      const created = await createSubscription.mutateAsync(payload);
      showToast({
        type: 'success',
        title: 'Subscription saved',
        message: `${created.serviceName} added to your tracker.`,
      });
      router.replace(`/subscription/${created.id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to save subscription',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <ScreenContainer keyboardAware>
      <AppHeader
        title="Add subscription"
        subtitle="Pick a service or enter a custom plan"
        showBack
      />
      <SubscriptionForm
        mode="create"
        defaultCurrency={user?.preferredCurrency ?? 'INR'}
        defaultReminderDays={user?.defaultReminderDays ?? [7, 3, 1, 0]}
        activeCount={activeCount}
        planTier={user?.planTier ?? 'free'}
        submitting={createSubscription.isPending}
        onSubmit={handleCreate}
      />
    </ScreenContainer>
  );
}
