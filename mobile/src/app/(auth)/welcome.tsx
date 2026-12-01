import { router } from 'expo-router';
import { BellRing, CalendarClock, ShieldCheck, Sparkles, TrendingDown } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SubTrackLogo } from '@/components/ui/SubTrackLogo';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppStore } from '@/store/appStore';
import { useToastStore } from '@/store/toastStore';

export default function WelcomeScreen() {
  const { colors } = useAppTheme();
  const enterDemoMode = useAppStore((s) => s.enterDemoMode);
  const showToast = useToastStore((s) => s.showToast);

  const handleDemoPreview = () => {
    enterDemoMode();
    showToast({
      type: 'info',
      title: 'Demo Mode active',
      message: 'Exploring SubTrack with sample subscription records.',
    });
    router.replace('/(tabs)');
  };

  const highlights = [
    {
      icon: <CalendarClock size={18} color={colors.primary} />,
      title: 'Never miss a renewal',
      desc: 'Track upcoming bills, free trials, and custom billing cycles in one calendar.',
    },
    {
      icon: <TrendingDown size={18} color={colors.secondary} />,
      title: 'Know your real monthly spend',
      desc: 'Automatically converts yearly & quarterly plans into clear monthly equivalents.',
    },
    {
      icon: <BellRing size={18} color={colors.success} />,
      title: 'Timely, customizable reminders',
      desc: 'Get reminded 7, 3, or 1 day before renewals — before money leaves your account.',
    },
  ];

  return (
    <ScreenContainer>
      <View style={{ flex: 1, justifyContent: 'space-between', paddingVertical: 20, gap: 24 }}>
        <View style={{ gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <SubTrackLogo size={42} />
              <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.5 }}>
                SubTrack
              </Text>
            </View>
            <Badge label="Fintech Tracker" tone="primary" />
          </View>

          <View style={{ gap: 10, marginTop: 8 }}>
            <Text
              style={{
                fontSize: 32,
                lineHeight: 38,
                fontWeight: '800',
                letterSpacing: -0.8,
                color: colors.text,
              }}>
              Your subscriptions.{'\n'}
              <Text style={{ color: colors.primary }}>Your money. Your control.</Text>
            </Text>
            <Text style={{ fontSize: 15, lineHeight: 22, color: colors.textSecondary }}>
              Monitor Netflix, Spotify, cloud storage, AI tools, and recurring bills with clear
              budgets and renewal alerts.
            </Text>
          </View>

          <View style={{ gap: 10, marginTop: 4 }}>
            {highlights.map((item) => (
              <Card key={item.title} padding={14}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: colors.elevated,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    {item.icon}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                      {item.title}
                    </Text>
                    <Text style={{ fontSize: 13, lineHeight: 18, color: colors.textSecondary }}>
                      {item.desc}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor: colors.elevated,
            }}>
            <ShieldCheck size={16} color={colors.textMuted} />
            <Text style={{ flex: 1, fontSize: 12, lineHeight: 17, color: colors.textSecondary }}>
              SubTrack tracks your renewals and reminders only. It never accesses bank accounts or
              initiates charges.
            </Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Button
            label="Get Started"
            size="lg"
            fullWidth
            onPress={() => router.push('/(auth)/register')}
          />
          <Button
            label="Sign In"
            variant="outline"
            size="lg"
            fullWidth
            onPress={() => router.push('/(auth)/login')}
          />
          {__DEV__ ? (
            <Button
              label="Preview Demo Workspace"
              variant="ghost"
              size="md"
              fullWidth
              leftIcon={<Sparkles size={16} color={colors.primary} />}
              onPress={handleDemoPreview}
            />
          ) : null}
        </View>
      </View>
    </ScreenContainer>
  );
}
