import React, { useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import { BarChart, PieChart } from 'react-native-gifted-charts';

import { Card } from '@/components/ui/Card';
import { useAppTheme } from '@/hooks/useAppTheme';
import { CategoryBreakdownItem, MonthlyTrendPoint } from '@/utils/analytics';
import { formatCurrency } from '@/utils/currency';

interface MonthlyTrendChartProps {
  data: MonthlyTrendPoint[];
  currency: string;
  title?: string;
}

export function MonthlyTrendChart({
  data,
  currency,
  title = 'Monthly spending trend',
}: MonthlyTrendChartProps) {
  const { colors } = useAppTheme();
  const [chartWidth, setChartWidth] = useState(280);

  const handleLayout = (e: LayoutChangeEvent) => {
    const measured = Math.max(220, Math.floor(e.nativeEvent.layout.width - 48));
    setChartWidth(measured);
  };

  const maxVal = Math.max(...data.map((d) => d.amount), 100);
  const roundedMax = Math.ceil((maxVal * 1.2) / 500) * 500;
  const count = Math.max(data.length, 1);
  const barWidth = Math.max(18, Math.min(30, Math.floor(chartWidth / (count * 2))));
  const spacing = Math.max(12, Math.floor((chartWidth - barWidth * count) / Math.max(count, 1)));

  const barData = data.map((point, index) => ({
    value: point.amount,
    label: point.label,
    frontColor: index === data.length - 1 ? colors.primary : colors.secondary,
    topLabelComponent: () =>
      point.amount > 0 ? (
        <Text
          style={{
            fontSize: 10,
            color: colors.textMuted,
            marginBottom: 4,
            fontVariant: ['tabular-nums'],
          }}>
          {formatCurrency(point.amount, currency, { compact: true })}
        </Text>
      ) : null,
  }));

  return (
    <Card>
      <View onLayout={handleLayout} style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{title}</Text>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>Last 6 months</Text>
        </View>

        <View style={{ paddingTop: 10, overflow: 'hidden' }}>
          <BarChart
            data={barData}
            width={chartWidth}
            height={145}
            barWidth={barWidth}
            spacing={spacing}
            initialSpacing={8}
            roundedTop
            roundedBottom
            noOfSections={3}
            maxValue={roundedMax}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            rulesColor={colors.borderSubtle}
            rulesType="dashed"
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}
            hideYAxisText={false}
            yAxisLabelWidth={42}
            formatYLabel={(label) => {
              const num = Number(label);
              return Number.isFinite(num) ? formatCurrency(num, currency, { compact: true }) : label;
            }}
            isAnimated
          />
        </View>
      </View>
    </Card>
  );
}

interface CategoryDonutChartProps {
  items: CategoryBreakdownItem[];
  monthlyTotal: number;
  currency: string;
}

export function CategoryDonutChart({
  items,
  monthlyTotal,
  currency,
}: CategoryDonutChartProps) {
  const { colors } = useAppTheme();

  if (items.length === 0 || monthlyTotal <= 0) {
    return null;
  }

  const pieData = items.map((item) => ({
    value: item.monthlyTotal,
    color: item.color,
    text: `${item.percentage}%`,
  }));

  return (
    <Card>
      <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
          Spending by category
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <PieChart
              data={pieData}
              donut
              radius={64}
              innerRadius={43}
              innerCircleColor={colors.card}
              centerLabelComponent={() => (
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted }}>Monthly</Text>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '700',
                      color: colors.text,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {formatCurrency(monthlyTotal, currency)}
                  </Text>
                </View>
              )}
            />
          </View>

          <View style={{ flex: 1, minWidth: 160, gap: 8 }}>
            {items.slice(0, 5).map((item) => (
              <View
                key={item.categoryId}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: item.color,
                    }}
                  />
                  <Text numberOfLines={1} style={{ fontSize: 13, color: colors.text, flex: 1 }}>
                    {item.name}
                  </Text>
                </View>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: colors.textSecondary,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {formatCurrency(item.monthlyTotal, currency)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Card>
  );
}

interface MonthlyVsAnnualCardProps {
  monthlySpending: number;
  annualProjection: number;
  currency: string;
}

export function MonthlyVsAnnualCard({
  monthlySpending,
  annualProjection,
  currency,
}: MonthlyVsAnnualCardProps) {
  const { colors } = useAppTheme();

  return (
    <Card>
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
          Monthly vs Annual commitment
        </Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 12,
              backgroundColor: colors.primarySoft,
              gap: 4,
            }}>
            <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '600' }}>
              Monthly Avg
            </Text>
            <Text
              style={{
                fontSize: 18,
                fontWeight: '700',
                color: colors.text,
                fontVariant: ['tabular-nums'],
              }}>
              {formatCurrency(monthlySpending, currency)}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 12,
              backgroundColor: colors.secondarySoft,
              gap: 4,
            }}>
            <Text style={{ fontSize: 12, color: colors.secondary, fontWeight: '600' }}>
              Annual Run Rate
            </Text>
            <Text
              style={{
                fontSize: 18,
                fontWeight: '700',
                color: colors.text,
                fontVariant: ['tabular-nums'],
              }}>
              {formatCurrency(annualProjection, currency)}
            </Text>
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <View
            style={{
              height: 8,
              borderRadius: 999,
              backgroundColor: colors.elevated,
              overflow: 'hidden',
              flexDirection: 'row',
            }}>
            <View style={{ width: '8.33%', backgroundColor: colors.primary }} />
            <View style={{ flex: 1, backgroundColor: colors.secondary, opacity: 0.4 }} />
          </View>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            1 month represents 8.3% of your projected 12-month subscription commitment.
          </Text>
        </View>
      </View>
    </Card>
  );
}
