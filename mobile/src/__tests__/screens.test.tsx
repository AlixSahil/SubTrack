import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import WelcomeScreen from '@/app/(auth)/welcome';
import CalendarScreen from '@/app/(tabs)/calendar';
import HomeDashboardScreen from '@/app/(tabs)/index';
import InsightsScreen from '@/app/(tabs)/insights';
import SettingsScreen from '@/app/(tabs)/settings';
import SubscriptionsScreen from '@/app/(tabs)/subscriptions';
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

describe('Phase 1 Core Screens', () => {
  it('renders Welcome screen with SubTrack branding and auth CTAs', async () => {
    const { getByText } = await render(<WelcomeScreen />);
    expect(getByText('SubTrack')).toBeTruthy();
    expect(getByText('Get Started')).toBeTruthy();
    expect(getByText('Sign In')).toBeTruthy();
  });

  it('renders Home Dashboard computed metrics in Demo Mode and supports Empty State', async () => {
    useAppStore.getState().enterDemoMode();
    const { getByText, getAllByText, rerender } = await render(<HomeDashboardScreen />);

    expect(getByText('Financial Overview')).toBeTruthy();
    expect(getAllByText(/2,847/).length).toBeGreaterThanOrEqual(1);
    expect(getAllByText(/34,164/).length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      useAppStore.getState().clearDemoData();
    });
    await rerender(<HomeDashboardScreen />);
    expect(getByText('No subscriptions yet')).toBeTruthy();
  });

  it('renders Subscriptions, Calendar, Insights, and Settings tabs cleanly', async () => {
    useAppStore.getState().enterDemoMode();

    const subs = await render(<SubscriptionsScreen />);
    expect(subs.getByText('Subscriptions')).toBeTruthy();
    expect(subs.getByText('Netflix')).toBeTruthy();

    const cal = await render(<CalendarScreen />);
    expect(cal.getByText('Renewal Calendar')).toBeTruthy();

    const insights = await render(<InsightsScreen />);
    expect(insights.getByText('Insights')).toBeTruthy();
    expect(insights.getByText('Ask SubTrack AI')).toBeTruthy();

    const settings = await render(<SettingsScreen />);
    expect(settings.getByText('Settings')).toBeTruthy();
    await fireEvent.press(settings.getByText('Dark'));
    expect(useAppStore.getState().themeMode).toBe('dark');
  });
});
