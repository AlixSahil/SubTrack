import { router } from 'expo-router';
import { ArrowUpDown, Layers, Plus, Search, Sparkles } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { QueryStateBanner } from '@/components/ui/QueryStateBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { CATEGORIES } from '@/constants/catalog';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData } from '@/hooks/useSubTrackData';
import { CategoryId, SubscriptionStatus } from '@/types/subscription';
import { getMonthlyEquivalent } from '@/utils/billing';
import { formatCurrency, roundMoney } from '@/utils/currency';

type StatusFilter = 'all' | SubscriptionStatus;
type SortOption = 'renewal' | 'amount' | 'name';

export default function SubscriptionsScreen() {
  const { colors } = useAppTheme();
  const { user, subscriptions, isLoading, isError, errorMessage, isUnauthorized, refetch } =
    useWorkspaceData();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('renewal');

  const currency = user?.preferredCurrency ?? 'INR';

  const statusTabs: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'trial', label: 'Free Trials' },
    { key: 'paused', label: 'Paused' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'archived', label: 'Archived' },
  ];

  const activeTrials = useMemo(
    () => subscriptions.filter((s) => s.isTrial || s.status === 'trial'),
    [subscriptions],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return subscriptions
      .filter((sub) => {
        if (statusFilter === 'trial') {
          if (!sub.isTrial && sub.status !== 'trial') return false;
        } else if (statusFilter !== 'all' && sub.status !== statusFilter) {
          return false;
        }

        if (categoryFilter !== 'all' && sub.categoryId !== categoryFilter) {
          return false;
        }

        if (q && !sub.serviceName.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'amount') {
          return getMonthlyEquivalent(b) - getMonthlyEquivalent(a);
        }
        if (sortBy === 'name') {
          return a.serviceName.localeCompare(b.serviceName);
        }
        const dateA = a.isTrial && a.trialEndDate ? a.trialEndDate : a.nextPaymentDate;
        const dateB = b.isTrial && b.trialEndDate ? b.trialEndDate : b.nextPaymentDate;
        return dateA.localeCompare(dateB);
      });
  }, [subscriptions, statusFilter, categoryFilter, query, sortBy]);

  const filteredMonthlySum = useMemo(
    () => roundMoney(filtered.reduce((sum, s) => sum + getMonthlyEquivalent(s), 0)),
    [filtered],
  );

  const cycleSort = () => {
    setSortBy((prev) => (prev === 'renewal' ? 'amount' : prev === 'amount' ? 'name' : 'renewal'));
  };

  const sortLabel =
    sortBy === 'renewal' ? 'Next renewal' : sortBy === 'amount' ? 'Highest spend' : 'A–Z';

  return (
    <ScreenContainer>
      <View style={{ gap: 14, paddingTop: 10 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View>
            <Text style={{ fontSize: 24, fontWeight: '800', letterSpacing: -0.5, color: colors.text }}>
              Subscriptions
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              {filtered.length} shown • {formatCurrency(filteredMonthlySum, currency)}/mo eq.
            </Text>
          </View>

          <Button
            label="Add"
            size="sm"
            leftIcon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => router.push('/subscription/new')}
          />
        </View>

        {/* Active Free Trials Highlight */}
        {activeTrials.length > 0 && statusFilter === 'all' ? (
          <Card padding={14} style={{ backgroundColor: colors.primarySoft, borderColor: `${colors.primary}40` }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Sparkles size={18} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    {activeTrials.length} active free {activeTrials.length === 1 ? 'trial' : 'trials'}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    Trials never convert automatically without your confirmation.
                  </Text>
                </View>
              </View>
              <Pressable onPress={() => setStatusFilter('trial')}>
                <Badge label="Review" tone="primary" />
              </Pressable>
            </View>
          </Card>
        ) : null}

        {/* Search & Sort */}
        <View style={{ gap: 10 }}>
          <Input
            placeholder="Search Netflix, Spotify, hosting..."
            value={query}
            onChangeText={setQuery}
            leftIcon={<Search size={17} color={colors.textMuted} />}
            rightElement={
              <Pressable
                onPress={cycleSort}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: colors.elevated,
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  borderRadius: 8,
                }}>
                <ArrowUpDown size={13} color={colors.textSecondary} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                  {sortLabel}
                </Text>
              </Pressable>
            }
          />

          {/* Status Pills */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {statusTabs.map((tab) => {
              const selected = statusFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setStatusFilter(tab.key)}
                  style={{
                    paddingHorizontal: 13,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: selected ? colors.primary : colors.card,
                    borderWidth: 1,
                    borderColor: selected ? colors.primary : colors.border,
                  }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: selected ? '#FFFFFF' : colors.textSecondary,
                    }}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Category Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pressable
              onPress={() => setCategoryFilter('all')}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 8,
                backgroundColor: categoryFilter === 'all' ? colors.elevated : 'transparent',
                borderWidth: 1,
                borderColor: categoryFilter === 'all' ? colors.primary : colors.border,
              }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: categoryFilter === 'all' ? colors.primary : colors.textMuted,
                }}>
                All categories
              </Text>
            </Pressable>
            {CATEGORIES.map((cat) => {
              const selected = categoryFilter === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryFilter(selected ? 'all' : cat.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: selected ? colors.elevated : 'transparent',
                    borderWidth: 1,
                    borderColor: selected ? cat.color : colors.border,
                  }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: cat.color }} />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: selected ? colors.text : colors.textSecondary,
                    }}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Subscription List */}
        {isError && errorMessage ? (
          <QueryStateBanner
            message={errorMessage}
            isUnauthorized={isUnauthorized}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : null}

        {isLoading ? (
          <DashboardSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Layers size={26} color={colors.primary} />}
            title={subscriptions.length === 0 ? 'No subscriptions added' : 'No matching subscriptions'}
            description={
              subscriptions.length === 0
                ? 'Choose from our service catalog or create a custom recurring plan.'
                : 'Try clearing your search or changing the status/category filters.'
            }
            actionLabel={subscriptions.length === 0 ? 'Add Subscription' : 'Reset Filters'}
            onAction={() => {
              if (subscriptions.length === 0) {
                router.push('/subscription/new');
              } else {
                setQuery('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }
            }}
          />
        ) : (
          <View style={{ gap: 10 }}>
            {filtered.map((sub) => (
              <SubscriptionCard
                key={sub.id}
                subscription={sub}
                showMonthlyEquivalent
                onPress={() => router.push(`/subscription/${sub.id}`)}
              />
            ))}
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}
