import { router } from 'expo-router';
import React from 'react';

import { SubscriptionForm } from '@/components/subscriptions/SubscriptionForm';
import { AppHeader } from '@/components/ui/AppHeader';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { CreateSubscriptionInput, useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

export default function NewSubscriptionScreen() {
  const user = useAppStore((s) => s.user);
  const subscriptions = useAppStore((s) => s.subscriptions);
  const addSubscription = useAppStore((s) => s.addSubscription);
  const showToast = useToastStore((s) => s.showToast);

  const activeCount = subscriptions.filter((s) => s.status === 'active').length;

  const handleCreate = (payload: CreateSubscriptionInput) => {
    const created = addSubscription(payload);
    showToast({
      type: 'success',
      title: 'Subscription saved',
      message: `${created.serviceName} added to your tracker.`,
    });
    router.replace(`/subscription/${created.id}`);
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
        onSubmit={handleCreate}
      />
    </ScreenContainer>
  );
}
