import { AppSymbol } from '@/components/AppSymbol';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { resolveFeatureAccess } from '@/services/accessService';
import { type AppTheme } from '@/theme';
import { formatMoneyFromCents, type CurrencyCode } from '@/utils/currency';
import {
  getMoneyInsights,
  MIN_DAYS_FOR_PROJECTION,
  type SavingsLedger,
} from '@/utils/savings';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, ProgressBar, Text, useTheme } from 'react-native-paper';

/** "today", "19 Sep", or "19 Sep 2025" when the year isn't the current one. */
export function formatTrackingStart(startMs: number, now = new Date()) {
  const start = new Date(startMs);
  if (
    start.getFullYear() === now.getFullYear() &&
    start.getMonth() === now.getMonth() &&
    start.getDate() === now.getDate()
  ) {
    return 'today';
  }
  return start.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(start.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

type MoneyInsightsCardProps = {
  ledger: SavingsLedger;
  currencyCode: CurrencyCode;
};

function InsightRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme<AppTheme>();
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant='bodyMedium' style={{ color: theme.colors.onSurfaceVariant }}>
        {label}
      </Text>
      <Text variant='titleSmall'>{value}</Text>
    </View>
  );
}

export default function MoneyInsightsCard({
  ledger,
  currencyCode,
}: MoneyInsightsCardProps) {
  const theme = useTheme<AppTheme>();
  const [allowed, setAllowed] = useState(false);
  const insights = useMemo(() => getMoneyInsights(ledger), [ledger]);

  const loadAccess = useCallback(() => {
    resolveFeatureAccess()
      .then((access) => setAllowed(access.canViewAdvancedInsights))
      .catch((error) => {
        console.error('Error resolving money insights access:', error);
        setAllowed(false);
      });
  }, []);

  useLiveRefresh(loadAccess);

  if (ledger.trackingStartMs === null) {
    return null;
  }

  const money = (cents: number) =>
    formatMoneyFromCents(cents, currencyCode, { compact: true });
  const { lifetime, nextMilestone } = insights;
  const lifetimeSaved = Math.max(0, lifetime.savedCents);
  const ratePercent = Math.round(insights.savingsRate * 100);
  const toGoCents = nextMilestone
    ? Math.max(0, nextMilestone.targetCents - lifetimeSaved)
    : 0;
  const since = formatTrackingStart(ledger.trackingStartMs);
  const sinceLabel = `Saved since ${since}`;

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
        <View style={styles.header}>
          <AppSymbol name='wallet-outline' size={22} color={theme.appColors.success} />
          <Text variant='titleLarge'>Money insights</Text>
        </View>

        <View
          accessible
          accessibilityLabel={`${money(lifetimeSaved)} saved since ${since}`}
        >
          <Text variant='labelLarge' style={{ color: theme.colors.onSurfaceVariant }}>
            {sinceLabel}
          </Text>
          <Text
            variant='displaySmall'
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[styles.total, { color: theme.appColors.success }]}
          >
            {money(lifetimeSaved)}
          </Text>
        </View>
        <Text variant='bodyMedium' style={[styles.copy, { color: theme.colors.onSurfaceVariant }]}>
          Your old habit would have cost {money(lifetime.baselineCostCents)}. You spent{' '}
          {money(lifetime.spentCents)}.
        </Text>

        {allowed ? (
          <>
            <InsightRow
              label='Spent less than usual'
              value={`${Math.max(0, ratePercent)}%`}
            />
            {insights.pace7dCents !== null && insights.pace30dCents !== null ? (
              <>
                <InsightRow
                  label='Average saved per day (last 7 days)'
                  value={money(Math.max(0, insights.pace7dCents))}
                />
                <InsightRow
                  label='Expected savings this month'
                  value={money(Math.max(0, insights.projectedMonthCents ?? 0))}
                />
                <InsightRow
                  label='Expected savings in the next 12 months'
                  value={money(Math.max(0, insights.projectedYearCents ?? 0))}
                />
              </>
            ) : (
              <Text
                variant='bodySmall'
                style={[styles.copy, { color: theme.colors.onSurfaceVariant }]}
              >
                Daily average and expected savings appear after {MIN_DAYS_FOR_PROJECTION} full days of tracking.
              </Text>
            )}
            {nextMilestone && (
              <View
                style={styles.milestone}
                accessible
                accessibilityLabel={`Next goal: save ${nextMilestone.label}, ${money(
                  nextMilestone.targetCents,
                )}. ${money(toGoCents)} to go.`}
              >
                <View style={styles.row}>
                  <Text variant='bodyMedium' style={styles.goalLabel}>
                    Next goal: save {nextMilestone.label}
                  </Text>
                  <Text variant='titleSmall'>{money(nextMilestone.targetCents)}</Text>
                </View>
                <ProgressBar
                  progress={Math.min(1, Math.max(0, nextMilestone.progress))}
                  color={theme.appColors.success}
                  style={styles.progress}
                />
                <Text
                  variant='bodySmall'
                  style={[styles.toGo, { color: theme.colors.onSurfaceVariant }]}
                >
                  {money(toGoCents)} to go
                </Text>
              </View>
            )}
          </>
        ) : (
          <>
            <Text variant='bodyMedium' style={[styles.copy, { color: theme.colors.onSurfaceVariant }]}>
              Premium shows your average saved per day, expected savings for the month and year, and your next savings goal.
            </Text>
            <Button
              mode='outlined'
              onPress={() => router.push('/?paywall=true&placement=feature')}
            >
              See Premium
            </Button>
          </>
        )}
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
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  total: {
    fontWeight: '700',
  },
  copy: {
    lineHeight: 21,
    marginBottom: 12,
    marginTop: 4,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  milestone: {
    marginTop: 8,
  },
  goalLabel: {
    flex: 1,
    marginRight: 12,
  },
  toGo: {
    marginTop: 6,
  },
  progress: {
    borderRadius: 4,
    height: 8,
    marginTop: 4,
  },
});
