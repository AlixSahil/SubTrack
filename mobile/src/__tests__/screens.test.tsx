import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import WelcomeScreen from '@/app/(auth)/welcome';
import CalendarScreen from '@/app/(tabs)/calendar';
import HomeDashboardScreen from '@/app/(tabs)/index';
import InsightsScreen from '@/app/(tabs)/insights';
import SettingsScreen from '@/app/(tabs)/settings';
import SubscriptionsScreen from '@/app/(tabs)/subscriptions';
import AiAssistantScreen from '@/app/ai-assistant';
import BudgetScreen from '@/app/budget';
import NotificationsSettingsScreen from '@/app/notifications-settings';
import { useAppStore } from '@/store/appStore';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => false),
  },
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  PieChart: () => null,
}));

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('Phase 1 & 3 Core Screens', () => {
  it('renders Welcome screen with SubTrack branding and auth CTAs', async () => {
    const { getByText } = await renderWithQuery(<WelcomeScreen />);
    expect(getByText('SubTrack')).toBeTruthy();
    expect(getByText('Get Started')).toBeTruthy();
    expect(getByText('Sign In')).toBeTruthy();
  });

  it('renders Home Dashboard computed metrics in Demo Mode and supports Empty State', async () => {
    useAppStore.getState().enterDemoMode();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { getByText, getAllByText, rerender } = await render(
      <QueryClientProvider client={queryClient}>
        <HomeDashboardScreen />
      </QueryClientProvider>,
    );

    expect(getByText('Financial Overview')).toBeTruthy();
    expect(getAllByText(/2,847/).length).toBeGreaterThanOrEqual(1);
    expect(getAllByText(/34,164/).length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      useAppStore.getState().clearDemoData();
    });
    await rerender(
      <QueryClientProvider client={queryClient}>
        <HomeDashboardScreen />
      </QueryClientProvider>,
    );
    expect(getByText('No subscriptions yet')).toBeTruthy();
  });

  it('renders Subscriptions, Calendar, Insights, and Settings tabs cleanly', async () => {
    useAppStore.getState().enterDemoMode();

    const subs = await renderWithQuery(<SubscriptionsScreen />);
    expect(subs.getByText('Subscriptions')).toBeTruthy();
    expect(subs.getByText('Netflix')).toBeTruthy();

    const cal = await renderWithQuery(<CalendarScreen />);
    expect(cal.getByText('Renewal Calendar')).toBeTruthy();

    const insights = await renderWithQuery(<InsightsScreen />);
    expect(insights.getByText('Insights')).toBeTruthy();
    expect(insights.getByText('Ask SubTrack AI')).toBeTruthy();

    const settings = await renderWithQuery(<SettingsScreen />);
    expect(settings.getByText('Settings')).toBeTruthy();
    await fireEvent.press(settings.getByText('Dark'));
    expect(useAppStore.getState().themeMode).toBe('dark');
  });

  it('renders Calendar month navigation and Notifications settings cleanly', async () => {
    useAppStore.getState().enterDemoMode();

    const cal = await renderWithQuery(<CalendarScreen />);
    await fireEvent.press(cal.getByLabelText('Next month'));
    expect(cal.getByText('EXPECTED THIS MONTH')).toBeTruthy();

    const notif = await renderWithQuery(<NotificationsSettingsScreen />);
    expect(notif.getByText('Notification settings')).toBeTruthy();
    expect(notif.getByText('Renewal push alerts')).toBeTruthy();
    expect(notif.getByText('Registered devices')).toBeTruthy();
  });

  it('renders Budget and AI Assistant screens with grounded prompt interaction', async () => {
    useAppStore.getState().enterDemoMode();

    const budget = await renderWithQuery(<BudgetScreen />);
    expect(budget.getByText('Monthly budget')).toBeTruthy();
    expect(budget.getByText('Save Budget')).toBeTruthy();

    const ai = await renderWithQuery(<AiAssistantScreen />);
    expect(ai.getByText('SubTrack AI')).toBeTruthy();
    await fireEvent.press(ai.getByText('How much am I spending every month?'));
    expect(ai.getByText(/monthly equivalent spending/i)).toBeTruthy();
  });
});
