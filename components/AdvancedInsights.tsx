import {
  getCopingEffectiveness,
  getPeakSmokingHours,
  type CopingEffectiveness,
  type PeakWindow,
} from '@/services/insightService';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeBarChart } from '@/components/SafeCharts';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { resolveFeatureAccess } from '@/services/accessService';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { useAppMotion } from '@/hooks/useAppMotion';
import { router } from 'expo-router';

const Y_AXIS_LABEL_WIDTH = 32;
const CHART_SECTIONS = 3;
const MAX_BAR_WIDTH = 56;

/** Rounds a peak up to a clean axis maximum (three sections of 1/2/5 × 10^n). */
export function getPeakAxisMax(peak: number) {
  const rawStep = Math.max(1, (peak * 1.2) / CHART_SECTIONS);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step =
    [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= rawStep) ??
    10 * magnitude;
  return step * CHART_SECTIONS;
}

/** Centres the bars in the plot so the gridlines span the whole card. */
export function getPeakChartLayout(containerWidth: number, barCount: number) {
  const plotWidth = Math.max(0, containerWidth - Y_AXIS_LABEL_WIDTH - 12);
  const count = Math.max(1, barCount);
  const barWidth = Math.min(MAX_BAR_WIDTH, plotWidth / (count * 2.5));
  const spacing = count > 1 ? barWidth * 1.5 : 0;
  const span = count * barWidth + (count - 1) * spacing;
  const sideSpacing = Math.max(0, (plotWidth - span) / 2);
  return {
    // The library draws gridlines `endSpacing` past `width`, so subtract it
    // to make them exactly `plotWidth` long.
    chartWidth: plotWidth - sideSpacing,
    barWidth,
    spacing,
    initialSpacing: sideSpacing,
    endSpacing: sideSpacing,
  };
}

function hourLabel(hour: number) {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 || 12} ${suffix}`;
}

export default function AdvancedInsights() {
  const theme = useTheme();
  const [peak, setPeak] = useState<PeakWindow[]>([]);
  const [coping, setCoping] = useState<CopingEffectiveness[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const { reduceMotion } = useAppMotion();

  const load = useCallback(() => {
    Promise.all([
      getPeakSmokingHours(),
      getCopingEffectiveness(),
      resolveFeatureAccess(),
    ])
      .then(([hours, strategies, access]) => {
        setPeak(hours);
        setCoping(strategies);
        setAllowed(access.canViewAdvancedInsights);
      })
      .catch((error) => {
        console.error('Error loading advanced insights:', error);
        setPeak([]);
        setCoping([]);
      });
  }, []);

  useLiveRefresh(load);

  if (!allowed) {
    return (
      <Card
        mode='contained'
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.elevation.level1,
            borderColor: theme.colors.outlineVariant,
          },
        ]}
      >
        <Card.Content>
          <Text variant='titleLarge'>Pattern insights</Text>
          <Text style={[styles.copy, { color: theme.colors.onSurfaceVariant }]}>
            Premium identifies peak-risk hours and which coping strategies work best for you.
          </Text>
          <Button mode='outlined' onPress={() => router.push('/?paywall=true&placement=feature')}>
            See Premium
          </Button>
        </Card.Content>
      </Card>
    );
  }

  if (peak.length === 0 && coping.length === 0) {
    return (
      <Card
        mode='contained'
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.elevation.level1,
            borderColor: theme.colors.outlineVariant,
          },
        ]}
      >
        <Card.Content>
          <Text variant='titleLarge'>Pattern insights</Text>
          <Text style={[styles.copy, { color: theme.colors.onSurfaceVariant }]}>
            Keep recording cigarettes and rescue sessions. Insights appear after enough days to avoid misleading conclusions.
          </Text>
        </Card.Content>
      </Card>
    );
  }

  return (
    <Card
      mode='contained'
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.elevation.level1,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Card.Content>
        <Text variant='titleLarge'>Your patterns</Text>
        {peak.length > 0 && (
          <>
            <Text style={styles.copy}>
              Your most frequently recorded time is around {hourLabel(peak[0].hour)}.
            </Text>
            <View
              accessible
              accessibilityLabel={`Peak smoking hours: ${peak.map((item) => `${hourLabel(item.hour)}, ${item.count}`).join('; ')}`}
              onLayout={(event) => setChartWidth(Math.floor(event.nativeEvent.layout.width))}
            >
              {chartWidth > 0 && (() => {
                const layout = getPeakChartLayout(chartWidth, peak.length);
                const axisStyle = { color: theme.colors.onSurfaceVariant, fontSize: 11 };
                return (
                  <SafeBarChart
                    data={peak.map((item) => ({
                      value: item.count,
                      label: hourLabel(item.hour),
                      frontColor: theme.colors.primary,
                    }))}
                    barWidth={layout.barWidth}
                    disableScroll
                    endSpacing={layout.endSpacing}
                    height={130}
                    initialSpacing={layout.initialSpacing}
                    isAnimated={!reduceMotion}
                    maxValue={getPeakAxisMax(Math.max(...peak.map((item) => item.count)))}
                    noOfSections={CHART_SECTIONS}
                    barBorderTopLeftRadius={6}
                    barBorderTopRightRadius={6}
                    rulesColor={theme.colors.outlineVariant}
                    rulesType='dashed'
                    showValuesAsTopLabel
                    spacing={layout.spacing}
                    topLabelTextStyle={{ color: theme.colors.onSurface, fontSize: 12 }}
                    width={layout.chartWidth}
                    xAxisLabelTextStyle={axisStyle}
                    xAxisThickness={0}
                    yAxisLabelWidth={Y_AXIS_LABEL_WIDTH}
                    yAxisTextStyle={axisStyle}
                    yAxisThickness={0}
                  />
                );
              })()}
            </View>
          </>
        )}
        {coping.map((item) => (
          <View key={item.strategy} style={styles.row}>
            <Text>{item.strategy.replace('_', ' ')}</Text>
            <Text>{item.rate}% helpful outcomes</Text>
          </View>
        ))}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 24,
    overflow: 'hidden',
  },
  copy: { marginTop: 10, marginBottom: 16, lineHeight: 21 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
});
