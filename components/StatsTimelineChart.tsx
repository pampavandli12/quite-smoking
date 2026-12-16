import { type AppTheme } from '@/theme';
import { AppSymbol, type AppSymbolName } from '@/components/AppSymbol';
import { SafeLineChart, type SafeChartPoint } from '@/components/SafeCharts';
import { Segmented } from '@/components/ui';
import { useAppMotion } from '@/hooks/useAppMotion';
import {
  calculateProgressAxisMax,
  calculateProgressChartLayout,
  formatProgressTooltip,
  getProgressChartFullLabel,
  getProgressChartLabels,
  getProgressChartVerticalLayout,
} from '@/utils/progressChart';
import { formatMoney, type CurrencyCode } from '@/utils/currency';
import {
  getAverage,
  getAverageLabel,
  getAvoidedBreakdown,
  getComparisonLabel,
  getPercentageChange,
  getSavings,
  getTotalLabel,
  type SmokingBaseline,
  type StatsPeriod,
} from '@/utils/statistics';
import { useMemo, useState } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Card, Surface, Text, useTheme } from 'react-native-paper';

export type { StatsPeriod } from '@/utils/statistics';

type StatsTimelineChartProps = {
  chartData: number[];
  currencyCode: CurrencyCode;
  currentTotal: number;
  onPeriodChange: (period: StatsPeriod) => void;
  period: StatsPeriod;
  previousTotal: number;
  smokingSettings: SmokingBaseline | null;
};

const PERIOD_LABELS: Record<StatsPeriod, string> = {
  week: 'Week',
  month: 'Month',
  year: 'Year',
};

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;
const METRIC_OPTIONS = [
  { value: 'smoked', label: 'Smoked' },
  { value: 'avoided', label: 'Avoided' },
] as const;
type Metric = (typeof METRIC_OPTIONS)[number]['value'];

function SummaryCard({
  accessibilityLabel,
  icon,
  label,
  tone,
  unit,
  value,
}: {
  accessibilityLabel: string;
  icon: AppSymbolName;
  label: string;
  tone: string;
  unit: string;
  value: number;
}) {
  const theme = useTheme();
  return (
    <Card
      accessible
      accessibilityLabel={accessibilityLabel}
      mode='contained'
      style={[
        styles.summaryCard,
        {
          backgroundColor: theme.colors.elevation.level1,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Card.Content style={styles.summaryContent}>
        <View style={styles.summaryHeading}>
          <Text
            numberOfLines={2}
            variant='labelLarge'
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            {label}
          </Text>
          <AppSymbol name={icon} size={20} color={tone} />
        </View>
        <Text variant='headlineLarge' style={[styles.summaryValue, { color: tone }]}>
          {value}
        </Text>
        <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
          {unit}
        </Text>
      </Card.Content>
    </Card>
  );
}

function PointTooltip({
  comparison,
  item,
}: {
  comparison: string;
  item?: SafeChartPoint;
}) {
  const theme = useTheme();
  if (!item) return null;
  const copy = formatProgressTooltip(
    item.tooltipLabel ?? item.label ?? 'Period',
    item.value,
    comparison,
  );
  return (
    <Surface
      style={[
        styles.tooltip,
        {
          backgroundColor: theme.colors.inverseSurface,
          shadowColor: theme.colors.shadow,
        },
      ]}
      elevation={3}
    >
      <Text variant='labelMedium' style={{ color: theme.colors.inverseOnSurface }}>
        {copy.title}
      </Text>
      <Text
        variant='titleSmall'
        style={[styles.tooltipValue, { color: theme.colors.inverseOnSurface }]}
      >
        {copy.value}
      </Text>
      <Text
        numberOfLines={1}
        variant='bodySmall'
        style={{ color: theme.colors.inverseOnSurface, opacity: 0.72 }}
      >
        {copy.comparison}
      </Text>
    </Surface>
  );
}

export default function StatsTimelineChart({
  chartData,
  currencyCode,
  currentTotal,
  onPeriodChange,
  period,
  previousTotal,
  smokingSettings,
}: StatsTimelineChartProps) {
  const theme = useTheme<AppTheme>();
  const { width: windowWidth } = useWindowDimensions();
  const { reduceMotion } = useAppMotion();
  const [chartWidth, setChartWidth] = useState(0);
  const [metric, setMetric] = useState<Metric>('smoked');
  // Avoided needs a baseline to compare with.
  const showsAvoided = metric === 'avoided' && smokingSettings !== null;
  const values = useMemo(
    () =>
      showsAvoided
        ? getAvoidedBreakdown(smokingSettings, period, chartData)
        : chartData,
    [chartData, period, showsAvoided, smokingSettings],
  );
  const average = getAverage(period, currentTotal);
  const comparisonLabel = getComparisonLabel(period);
  const percentageChange = getPercentageChange(currentTotal, previousTotal);
  const { cigarettesSaved, moneySaved } = getSavings(
    smokingSettings,
    period,
    currentTotal,
  );
  const labels = useMemo(
    () => getProgressChartLabels(period, chartWidth),
    [chartWidth, period],
  );
  const data = useMemo<SafeChartPoint[]>(
    () =>
      values.map((value, index) => {
        const fullLabel = getProgressChartFullLabel(period, index);
        return {
          value,
          label: labels[index] ?? '',
          tooltipLabel: fullLabel,
          hideDataPoint: value === 0,
          accessibilityLabel: `${fullLabel}: ${value} ${
            value === 1 ? 'cigarette' : 'cigarettes'
          }${showsAvoided ? ' avoided' : ''}`,
        };
      }),
    [labels, period, showsAvoided, values],
  );
  const chartLayout = calculateProgressChartLayout(chartWidth, data.length);
  const chartVertical = getProgressChartVerticalLayout();
  const axisMaximum = calculateProgressAxisMax(values);
  const hasData = values.some((value) => value > 0);
  const comparisonCopy = showsAvoided
    ? 'Compared with your usual amount'
    : previousTotal > 0
      ? `${Math.abs(percentageChange)}% ${
          percentageChange <= 0 ? 'lower' : 'higher'
        } than ${comparisonLabel}`
      : `No complete ${comparisonLabel} comparison yet`;
  const timelineSummary = data
    .map((item) => item.accessibilityLabel)
    .filter(Boolean)
    .join(', ');
  const costPerCigaretteDisplay = smokingSettings?.costPerCigaretteCents
    ? formatMoney(
        smokingSettings.costPerCigaretteCents / 100,
        currencyCode,
      )
    : formatMoney(0, currencyCode);
  const stackSummaryCards = windowWidth < 350;

  const handleChartLayout = (event: LayoutChangeEvent) => {
    setChartWidth(Math.floor(event.nativeEvent.layout.width));
  };

  return (
    <>
      <View style={styles.periodSelector}>
        <Segmented onChange={onPeriodChange} options={PERIOD_OPTIONS} value={period} />
      </View>

      <View
        style={[
          styles.summaryRow,
          stackSummaryCards && styles.summaryRowStacked,
        ]}
      >
        <SummaryCard
          accessibilityLabel={`${average} cigarettes ${getAverageLabel(period).toLowerCase()}`}
          icon='chart-line'
          label={getAverageLabel(period)}
          tone={theme.colors.secondary}
          unit={average === 1 ? 'cigarette' : 'cigarettes'}
          value={average}
        />
        <SummaryCard
          accessibilityLabel={`${currentTotal} cigarettes ${getTotalLabel(period).toLowerCase()}`}
          icon='counter'
          label={getTotalLabel(period)}
          tone={theme.colors.primary}
          unit={currentTotal === 1 ? 'cigarette' : 'cigarettes'}
          value={currentTotal}
        />
      </View>

      {smokingSettings && (currentTotal > 0 || chartData.some((value) => value > 0)) && (
        <Card
          mode='contained'
          style={[
            styles.savingsCard,
            {
              backgroundColor:
                moneySaved >= 0
                  ? theme.appColors.successContainer
                  : theme.appColors.warningContainer,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <Card.Content style={styles.savingsContent}>
            <View
              style={[
                styles.savingsIcon,
                {
                  backgroundColor:
                    moneySaved >= 0
                      ? theme.appColors.success
                      : theme.appColors.warning,
                },
              ]}
            >
              <AppSymbol
                name='wallet-outline'
                size={28}
                color={theme.colors.surface}
              />
            </View>
            <View style={styles.savingsCopy}>
              <Text variant='labelLarge' style={{ color: theme.colors.onSurfaceVariant }}>
                {moneySaved >= 0 ? 'Estimated savings' : 'Above baseline'} ·{' '}
                {PERIOD_LABELS[period]}
              </Text>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                variant='headlineLarge'
                style={[
                  styles.savingsValue,
                  {
                    color:
                      moneySaved >= 0
                        ? theme.appColors.success
                        : theme.appColors.warning,
                  },
                ]}
              >
                {formatMoney(moneySaved, currencyCode, { compact: true })}
              </Text>
              <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                {costPerCigaretteDisplay} × {Math.abs(cigarettesSaved)}{' '}
                {moneySaved >= 0 ? 'avoided' : 'above baseline'}
              </Text>
            </View>
          </Card.Content>
        </Card>
      )}

      {smokingSettings ? (
        <View style={styles.periodSelector}>
          <Segmented onChange={setMetric} options={METRIC_OPTIONS} value={metric} />
        </View>
      ) : null}

      <Surface
        accessible
        accessibilityLabel={`${showsAvoided ? 'Avoided' : 'Smoking'} timeline. ${timelineSummary || 'No recorded values.'}`}
        onLayout={handleChartLayout}
        style={[
          styles.chartCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.outlineVariant,
          },
        ]}
        elevation={0}
      >
        <View style={styles.chartHeading}>
          <View style={styles.chartHeadingCopy}>
            <Text variant='titleMedium' style={styles.chartTitle}>
              {showsAvoided ? 'Avoided timeline' : 'Smoking timeline'}
            </Text>
            <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
              {period === 'week'
                ? 'Daily totals this week'
                : period === 'month'
                  ? 'Weekly totals this month'
                  : 'Monthly totals this year'}
            </Text>
          </View>
          <View
            style={[
              styles.chartIcon,
              { backgroundColor: theme.colors.secondaryContainer },
            ]}
          >
            <AppSymbol
              name='chart-timeline-variant'
              size={21}
              color={theme.colors.secondary}
            />
          </View>
        </View>

        {!hasData ? (
          <View style={styles.chartEmpty}>
            <View
              style={[
                styles.emptyIcon,
                { backgroundColor: theme.colors.surfaceVariant },
              ]}
            >
              <AppSymbol
                name='chart-line-variant'
                size={28}
                color={theme.colors.secondary}
              />
            </View>
            <Text variant='titleSmall' style={styles.emptyTitle}>
              Not enough data yet
            </Text>
            <Text
              variant='bodySmall'
              style={[styles.emptyMessage, { color: theme.colors.onSurfaceVariant }]}
            >
              Recorded moments will form a trend here.
            </Text>
          </View>
        ) : data.length === 1 ? (
          <View style={styles.chartEmpty}>
            <Text
              variant='displaySmall'
              style={[styles.singleValue, { color: theme.colors.primary }]}
            >
              {data[0].value}
            </Text>
            <Text style={{ color: theme.colors.onSurfaceVariant }}>
              {data[0].tooltipLabel} · keep recording to build a trend
            </Text>
          </View>
        ) : chartWidth > 0 ? (
          <View style={styles.chartPlot}>
            <SafeLineChart
              animationDuration={220}
              areaChart
              color={theme.colors.secondary}
              curvature={0.16}
              curved
              data={data}
              dataPointsColor={theme.colors.primary}
              dataPointsRadius={chartVertical.dataPointRadius}
              disableScroll
              endFillColor={theme.colors.surface}
              endOpacity={0}
              endSpacing={chartLayout.endSpacing}
              formatYLabel={(label) => String(Math.round(Number(label)))}
              height={chartVertical.plotHeight}
              hideRules={false}
              initialSpacing={chartLayout.initialSpacing}
              isAnimated={!reduceMotion}
              labelsExtraHeight={chartVertical.labelsExtraHeight}
              maxValue={axisMaximum}
              noOfSections={4}
              overflowBottom={chartVertical.overflowBottom}
              pointerConfig={{
                activatePointersOnLongPress: false,
                autoAdjustPointerLabelPosition: true,
                pointerColor: theme.colors.primary,
                pointerLabelComponent: (items) => (
                  <PointTooltip comparison={comparisonCopy} item={items[0]} />
                ),
                pointerLabelHeight: 78,
                pointerLabelWidth: 166,
                pointerStripColor: theme.colors.outline,
                pointerStripHeight: chartVertical.pointerStripHeight,
                pointerStripWidth: 1,
                radius: 6,
              }}
              rulesColor={theme.colors.outlineVariant}
              rulesType='dashed'
              showVerticalLines={false}
              spacing={chartLayout.spacing}
              startFillColor={theme.colors.secondaryContainer}
              startOpacity={theme.dark ? 0.22 : 0.34}
              thickness={2.5}
              width={chartLayout.plotWidth}
              xAxisLabelTextStyle={{
                color: theme.colors.onSurfaceVariant,
                fontSize: period === 'year' ? 9 : 11,
              }}
              xAxisLabelsHeight={chartVertical.xAxisLabelsHeight}
              xAxisThickness={0}
              yAxisLabelWidth={chartVertical.yAxisLabelWidth}
              yAxisTextStyle={{ color: theme.colors.onSurfaceVariant, fontSize: 11 }}
              yAxisThickness={0}
            />
          </View>
        ) : (
          <View style={styles.chartPlaceholder} />
        )}
        {hasData && data.length > 1 && (
          <Text
            variant='bodySmall'
            style={[styles.chartHint, { color: theme.colors.onSurfaceVariant }]}
          >
            Touch and drag across the line to explore values.
          </Text>
        )}
      </Surface>
    </>
  );
}

const styles = StyleSheet.create({
  periodSelector: {
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  summaryRowStacked: {
    flexDirection: 'column',
  },
  summaryCard: {
    borderRadius: 20,
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  summaryContent: {
    minHeight: 126,
    paddingVertical: 14,
  },
  summaryHeading: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    minHeight: 38,
  },
  summaryValue: {
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    marginTop: 2,
  },
  savingsCard: {
    borderRadius: 24,
    marginBottom: 16,
    overflow: 'hidden',
  },
  savingsContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  savingsIcon: {
    alignItems: 'center',
    borderRadius: 20,
    height: 54,
    justifyContent: 'center',
    width: 54,
  },
  savingsCopy: {
    flex: 1,
    minWidth: 0,
  },
  savingsValue: {
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  chartCard: {
    borderRadius: 24,
    marginBottom: 24,
    paddingBottom: 18,
    paddingHorizontal: 4,
    paddingTop: 18,
  },
  chartHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 14,
    paddingHorizontal: 10,
  },
  chartHeadingCopy: {
    flex: 1,
    minWidth: 0,
  },
  chartTitle: {
    fontWeight: '700',
  },
  chartIcon: {
    alignItems: 'center',
    borderRadius: 16,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  chartEmpty: {
    alignItems: 'center',
    height: 198,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyIcon: {
    alignItems: 'center',
    borderRadius: 999,
    height: 56,
    justifyContent: 'center',
    marginBottom: 12,
    width: 56,
  },
  emptyTitle: {
    fontWeight: '700',
  },
  emptyMessage: {
    marginTop: 4,
    textAlign: 'center',
  },
  singleValue: {
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  chartPlaceholder: {
    height: 198,
  },
  chartPlot: {
    width: '100%',
  },
  chartHint: {
    paddingHorizontal: 10,
    paddingTop: 10,
    textAlign: 'center',
  },
  tooltip: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    width: 166,
  },
  tooltipValue: {
    fontWeight: '700',
    marginVertical: 1,
  },
});
