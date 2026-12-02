import { router } from 'expo-router';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, List } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { CATEGORY_MAP } from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useCalendarMonth, useWorkspaceData } from '@/hooks/useSubTrackData';
import { CalendarEventItem } from '@/services/subtrackApi';
import { BillingFrequency, CategoryId, Subscription, SubscriptionStatus } from '@/types/subscription';
import {
  formatReadableDate,
  formatShortDate,
  toDateOnlyString,
} from '@/utils/billing';
import { formatCurrency, roundMoney } from '@/utils/currency';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function eventToCardSubscription(
  event: CalendarEventItem,
  existingMap: Map<string, Subscription>,
): Subscription {
  const existing = existingMap.get(event.subscriptionId);
  if (existing) {
    return {
      ...existing,
      nextPaymentDate: event.eventType === 'TRIAL_END' ? existing.nextPaymentDate : event.date,
      trialEndDate: event.eventType === 'TRIAL_END' ? event.date : existing.trialEndDate,
    };
  }
  const freq = event.billingFrequency.toLowerCase() as BillingFrequency;
  const status = event.status.toLowerCase() as SubscriptionStatus;
  return {
    id: event.subscriptionId,
    serviceName: event.serviceName,
    catalogId: event.catalogId ?? undefined,
    brandColor: event.brandColor ?? undefined,
    categoryId: (event.category.slug as CategoryId) ?? 'other',
    amount: event.amount,
    currency: event.currency,
    billingFrequency: freq,
    startDate: event.date,
    nextPaymentDate: event.date,
    status,
    isTrial: event.isTrial,
    trialEndDate: event.eventType === 'TRIAL_END' ? event.date : undefined,
    reminders: [],
    createdAt: event.date,
    updatedAt: event.date,
  };
}

export default function CalendarScreen() {
  const { colors } = useAppTheme();
  const { user, subscriptions } = useWorkspaceData();

  const now = new Date();
  const [cursorYear, setCursorYear] = useState(now.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(toDateOnlyString(now));
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  const {
    data: calendarData,
    isLoading,
    isError,
    errorMessage,
    refetch,
  } = useCalendarMonth(cursorYear, cursorMonth + 1);

  const currency = calendarData.currency ?? user?.preferredCurrency ?? 'INR';
  const monthPrefix = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}`;
  const monthLabel = new Date(cursorYear, cursorMonth, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const subById = useMemo(
    () => new Map(subscriptions.map((sub) => [sub.id, sub])),
    [subscriptions],
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const day of calendarData.days) {
      map.set(day.date, day.items);
    }
    return map;
  }, [calendarData.days]);

  const monthExpectedTotal = calendarData.monthExpectedTotal;
  const monthEventCount = calendarData.items.length;

  const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
  const firstWeekday = new Date(cursorYear, cursorMonth, 1).getDay();

  const calendarCells = useMemo(() => {
    const cells: { day: number | null; iso?: string }[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
      cells.push({ day, iso });
    }
    while (cells.length % 7 !== 0) cells.push({ day: null });
    return cells;
  }, [firstWeekday, daysInMonth, monthPrefix]);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const selectedDayTotal = roundMoney(
    selectedEvents
      .filter((e) => e.eventType === 'RENEWAL')
      .reduce((sum, e) => sum + e.amount, 0),
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(cursorYear, cursorMonth + delta, 1);
    const nextYear = next.getFullYear();
    const nextMonth = next.getMonth();
    setCursorYear(nextYear);
    setCursorMonth(nextMonth);
    if (nextYear === now.getFullYear() && nextMonth === now.getMonth()) {
      setSelectedDate(toDateOnlyString(now));
    } else {
      setSelectedDate(`${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`);
    }
  };

  return (
    <ScreenContainer>
      <View style={{ gap: 16, paddingTop: 10 }}>
        {/* Header + Mode Switcher */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View>
            <Text style={{ fontSize: 24, fontWeight: '800', letterSpacing: -0.5, color: colors.text }}>
              Renewal Calendar
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              {monthEventCount} scheduled in {monthLabel}
              {calendarData.trialEndingCount > 0
                ? ` · ${calendarData.trialEndingCount} trial${calendarData.trialEndingCount > 1 ? 's' : ''}`
                : ''}
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              backgroundColor: colors.elevated,
              borderRadius: 10,
              padding: 3,
              borderWidth: 1,
              borderColor: colors.border,
            }}>
            <Pressable
              onPress={() => setViewMode('calendar')}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                backgroundColor: viewMode === 'calendar' ? colors.card : 'transparent',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
              }}>
              <CalendarIcon size={14} color={viewMode === 'calendar' ? colors.primary : colors.textMuted} />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: viewMode === 'calendar' ? colors.text : colors.textMuted,
                }}>
                Grid
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('list')}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                backgroundColor: viewMode === 'list' ? colors.card : 'transparent',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
              }}>
              <List size={14} color={viewMode === 'list' ? colors.primary : colors.textMuted} />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: viewMode === 'list' ? colors.text : colors.textMuted,
                }}>
                List
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Month Expected Spend Summary */}
        <Card padding={14}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                EXPECTED THIS MONTH
              </Text>
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: '800',
                  color: colors.text,
                  marginTop: 2,
                  fontVariant: ['tabular-nums'],
                }}>
                {formatCurrency(monthExpectedTotal, currency)}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => shiftMonth(-1)}
                accessibilityLabel="Previous month"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.elevated,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <ChevronLeft size={18} color={colors.text} />
              </Pressable>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, minWidth: 102, textAlign: 'center' }}>
                {monthLabel}
              </Text>
              <Pressable
                onPress={() => shiftMonth(1)}
                accessibilityLabel="Next month"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colors.elevated,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <ChevronRight size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>
        </Card>

        {viewMode === 'calendar' ? (
          <>
            {/* Calendar Grid */}
            <Card padding={12}>
              <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                {WEEKDAYS.map((day) => (
                  <Text
                    key={day}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      fontSize: 11,
                      fontWeight: '600',
                      color: colors.textMuted,
                    }}>
                    {day}
                  </Text>
                ))}
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return <View key={`empty-${idx}`} style={{ width: '14.285%', height: 54 }} />;
                  }
                  const dayEvents = eventsByDate.get(cell.iso) ?? [];
                  const isSelected = selectedDate === cell.iso;
                  const isToday = toDateOnlyString(now) === cell.iso;
                  const dayTotal = dayEvents
                    .filter((e) => e.eventType === 'RENEWAL')
                    .reduce((sum, e) => sum + e.amount, 0);

                  return (
                    <Pressable
                      key={cell.iso}
                      onPress={() => setSelectedDate(cell.iso!)}
                      style={{
                        width: '14.285%',
                        height: 54,
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingVertical: 5,
                        borderRadius: 10,
                        backgroundColor: isSelected ? colors.primarySoft : 'transparent',
                        borderWidth: isSelected ? 1 : isToday ? 1 : 0,
                        borderColor: isSelected
                          ? colors.primary
                          : isToday
                            ? colors.border
                            : 'transparent',
                      }}>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: isSelected || isToday ? '700' : '500',
                          color: isSelected ? colors.primary : colors.text,
                        }}>
                        {cell.day}
                      </Text>

                      {/* Color-coded category dots */}
                      <View style={{ flexDirection: 'row', gap: 3, minHeight: 6 }}>
                        {dayEvents.slice(0, 3).map((e) => (
                          <View
                            key={`${e.subscriptionId}-${e.eventType}`}
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: 3,
                              backgroundColor:
                                e.category.color ??
                                CATEGORY_MAP[e.category.slug as CategoryId]?.color ??
                                colors.primary,
                            }}
                          />
                        ))}
                      </View>

                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 9,
                          fontWeight: '600',
                          color: dayTotal > 0 ? colors.textSecondary : 'transparent',
                        }}>
                        {dayTotal > 0 ? formatCurrency(dayTotal, currency, { compact: true }) : '0'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            {isError ? (
              <Card padding={14}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <Text style={{ flex: 1, fontSize: 13, color: colors.danger }}>
                    {errorMessage ?? 'Unable to sync calendar events.'}
                  </Text>
                  <Button label="Retry" size="sm" variant="secondary" onPress={() => void refetch()} />
                </View>
              </Card>
            ) : null}

            {/* Selected Day Details */}
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {formatReadableDate(selectedDate)}
                </Text>
                {selectedDayTotal > 0 ? (
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                    Total {formatCurrency(selectedDayTotal, currency)}
                  </Text>
                ) : null}
              </View>

              {isLoading ? (
                <Card padding={16}>
                  <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                    Loading projected renewals...
                  </Text>
                </Card>
              ) : selectedEvents.length === 0 ? (
                <Card padding={16}>
                  <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                    No subscriptions scheduled for {formatShortDate(selectedDate)}.
                  </Text>
                </Card>
              ) : (
                <View style={{ gap: 10 }}>
                  {selectedEvents.map((event) => (
                    <SubscriptionCard
                      key={`${event.subscriptionId}-${event.date}-${event.eventType}`}
                      subscription={eventToCardSubscription(event, subById)}
                      onPress={() => router.push(`/subscription/${event.subscriptionId}`)}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        ) : calendarData.items.length === 0 ? (
          <EmptyState
            icon={<CalendarIcon size={26} color={colors.primary} />}
            title="No renewals in this month"
            description="Switch months above or add an active recurring subscription to see projected billing dates."
            actionLabel="Add Subscription"
            onAction={() => router.push('/subscription/new')}
          />
        ) : (
          <View style={{ gap: 10 }}>
            {calendarData.items.map((event) => (
              <SubscriptionCard
                key={`${event.subscriptionId}-${event.date}-${event.eventType}`}
                subscription={eventToCardSubscription(event, subById)}
                onPress={() => router.push(`/subscription/${event.subscriptionId}`)}
              />
            ))}
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}
