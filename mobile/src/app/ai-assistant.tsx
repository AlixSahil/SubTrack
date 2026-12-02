import { Send, ShieldCheck, Sparkles } from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkspaceData, useWorkspaceMutations } from '@/hooks/useSubTrackData';
import { computeDashboardSummary } from '@/utils/analytics';
import { formatReadableDate, getMonthlyEquivalent } from '@/utils/billing';
import { formatCurrency } from '@/utils/currency';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const SUGGESTED_PROMPTS = [
  'How much am I spending every month?',
  'What are my most expensive subscriptions?',
  'Which subscriptions renew this week?',
  'Which free trials are ending soon?',
  'How is my monthly budget looking?',
];

export default function AiAssistantScreen() {
  const { colors } = useAppTheme();
  const { user, isDemoMode, subscriptions, budget } = useWorkspaceData();
  const { sendAiMessage } = useWorkspaceMutations();

  const currency = user?.preferredCurrency ?? 'INR';
  const summary = useMemo(
    () => computeDashboardSummary(subscriptions, budget),
    [subscriptions, budget],
  );

  const msgSeqRef = useRef(1);
  const [input, setInput] = useState('');
  const [assistantMode, setAssistantMode] = useState<'gemini' | 'grounded_fallback' | 'demo'>(
    isDemoMode ? 'demo' : 'gemini',
  );
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-ai',
      role: 'assistant',
      text: `Hi ${user?.name ?? 'there'} — I can analyze your tracked SubTrack subscriptions (${summary.activeCount} active, ${summary.trialCount} trials). Ask me about monthly spend, upcoming renewals, category totals, budget status, or savings scenarios.`,
    },
  ]);

  const answerFromLocalRecords = (question: string): string => {
    const q = question.toLowerCase();
    if (
      q.includes('bank') ||
      q.includes('card balance') ||
      q.includes('statement') ||
      q.includes('watch history')
    ) {
      return 'I only analyze subscriptions, payment history, and budget limits stored inside your SubTrack account — I cannot inspect bank accounts or external usage stats.';
    }

    if (subscriptions.length === 0) {
      return 'You do not have any subscriptions recorded in SubTrack yet. Add a subscription first so I can calculate real totals for you.';
    }

    if (q.includes('trial')) {
      const trials = subscriptions.filter((s) => s.isTrial || s.status === 'trial');
      if (trials.length === 0) return 'You currently have no active free trials tracked in SubTrack.';
      const list = trials
        .map(
          (t) =>
            `• ${t.serviceName} (ends ${formatReadableDate(t.trialEndDate ?? t.nextPaymentDate)}, expected ${formatCurrency(t.amount, t.currency)}/period)`,
        )
        .join('\n');
      return `Active free trials (${trials.length}):\n${list}`;
    }

    if (q.includes('budget') || q.includes('limit')) {
      return budget.monthlyLimit > 0
        ? `Your monthly spending is ${formatCurrency(summary.monthlySpending, currency)} out of your ${formatCurrency(budget.monthlyLimit, currency)} limit (${summary.budgetUtilizationPct}%, ${summary.budgetStatus}).`
        : `No monthly budget limit is configured yet. Current monthly spend is ${formatCurrency(summary.monthlySpending, currency)}.`;
    }

    if (q.includes('week') || q.includes('upcoming') || q.includes('renew')) {
      if (summary.upcomingRenewals.length === 0) {
        return 'No subscriptions are scheduled to renew in the next 7 days.';
      }
      const list = summary.upcomingRenewals
        .map(
          (s) =>
            `• ${s.serviceName}: ${s.isTrial ? 'Trial ends' : formatCurrency(s.amount, s.currency)} on ${formatReadableDate(s.isTrial && s.trialEndDate ? s.trialEndDate : s.nextPaymentDate)}`,
        )
        .join('\n');
      return `Renewing in the next 7 days (${summary.upcomingCount}):\n${list}`;
    }

    if (q.includes('expensive') || q.includes('highest') || q.includes('most')) {
      const top = subscriptions
        .filter((s) => s.status === 'active' && !s.isTrial)
        .sort((a, b) => getMonthlyEquivalent(b) - getMonthlyEquivalent(a))
        .slice(0, 3);
      if (top.length === 0) return 'No active paid subscriptions found.';
      const list = top
        .map(
          (s, idx) =>
            `${idx + 1}. ${s.serviceName} — ${formatCurrency(getMonthlyEquivalent(s), s.currency)}/month equivalent`,
        )
        .join('\n');
      return `Your highest monthly subscription commitments:\n${list}`;
    }

    const matchedCategory = summary.categoryBreakdown.find((c) =>
      q.includes(c.name.toLowerCase()),
    );
    if (matchedCategory) {
      return `You spend ${formatCurrency(matchedCategory.monthlyTotal, currency)}/month (${formatCurrency(matchedCategory.annualTotal, currency)}/year) across ${matchedCategory.count} ${matchedCategory.name.toLowerCase()} subscription(s).`;
    }

    if (q.includes('annual') || q.includes('year')) {
      return `Based on your ${summary.activeCount} active plans, your projected annual subscription expenditure is ${formatCurrency(summary.annualProjection, currency)} (~${formatCurrency(summary.monthlySpending, currency)}/month).`;
    }

    return `Your current monthly equivalent spending is ${formatCurrency(summary.monthlySpending, currency)} (${formatCurrency(summary.annualProjection, currency)}/year) across ${summary.activeCount} active subscriptions, with ${summary.upcomingCount} renewal(s) in the next 7 days.`;
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sendAiMessage.isPending) return;

    const seq = msgSeqRef.current++;
    const userMsg: ChatMessage = {
      id: `u-${seq}`,
      role: 'user',
      text: trimmed,
    };

    const priorHistory = messages
      .filter((m) => m.id !== 'welcome-ai')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    if (isDemoMode) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seq}`,
          role: 'assistant',
          text: answerFromLocalRecords(trimmed),
        },
      ]);
      return;
    }

    try {
      const response = await sendAiMessage.mutateAsync({
        message: trimmed,
        history: priorHistory,
      });
      setAssistantMode(response.mode);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seq}`,
          role: 'assistant',
          text: response.reply,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seq}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? `Could not reach SubTrack AI (${err.message}).`
              : 'Unable to reach SubTrack AI right now. Please try again.',
        },
      ]);
    }
  };

  return (
    <ScreenContainer scroll={false} keyboardAware>
      <AppHeader
        title="SubTrack AI"
        subtitle="Grounded strictly in your SubTrack data"
        showBack
        rightSlot={
          <Badge
            label={
              assistantMode === 'demo'
                ? 'Demo'
                : assistantMode === 'gemini'
                  ? 'Gemini AI'
                  : 'Grounded'
            }
            tone="primary"
          />
        }
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          padding: 10,
          borderRadius: 12,
          backgroundColor: colors.elevated,
          marginBottom: 12,
        }}>
        <ShieldCheck size={16} color={colors.success} />
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 16, color: colors.textSecondary }}>
          Analyzes only your SubTrack subscriptions, payment history, and budget limits — never accesses
          bank accounts, card statements, or external app usage.
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 10, paddingBottom: 14 }}
        showsVerticalScrollIndicator={false}>
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <View
              key={msg.id}
              style={{
                alignSelf: isUser ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                padding: 13,
                borderRadius: 16,
                backgroundColor: isUser ? colors.primary : colors.card,
                borderWidth: isUser ? 0 : 1,
                borderColor: colors.border,
              }}>
              {!isUser ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Sparkles size={13} color={colors.primary} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                    SubTrack Assistant
                  </Text>
                </View>
              ) : null}
              <Text
                style={{
                  fontSize: 14,
                  lineHeight: 20,
                  color: isUser ? '#FFFFFF' : colors.text,
                }}>
                {msg.text}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ gap: 10, paddingBottom: 14, paddingTop: 6 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {SUGGESTED_PROMPTS.map((prompt) => (
            <Pressable
              key={prompt}
              onPress={() => sendQuestion(prompt)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                {prompt}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Card padding={10}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder="Ask about spending, renewals, or trials..."
                value={input}
                onChangeText={setInput}
                onSubmitEditing={() => void sendQuestion(input)}
              />
            </View>
            <Button
              label="Send"
              size="md"
              loading={sendAiMessage.isPending}
              leftIcon={<Send size={15} color="#FFFFFF" />}
              onPress={() => void sendQuestion(input)}
            />
          </View>
        </Card>
      </View>
    </ScreenContainer>
  );
}
