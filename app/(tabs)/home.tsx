import { deleteSmokingLog, logSmokingEvent } from '@/db';
import { emitDataChange } from '@/services/dataEvents';
import DatePickerSheet from '@/components/DatePickerSheet';
import TriggerBottomSheet from '@/components/TriggerBottomSheet';
import { AppSymbol, appSymbolSource } from '@/components/AppSymbol';
import {
  AnimatedNumber,
  MetricCard,
  PremiumCard,
  ProgressRing,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
} from '@/components/ui';
import { getHomeSnapshot, type HomeSnapshot } from '@/services/homeSnapshotService';
import {
  detectCurrencyFromDevice,
  formatMoney,
  formatMoneyFromCents,
  type CurrencyCode,
} from '@/utils/currency';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { isSameLocalDay, MIN_LOG_TIMESTAMP_MS } from '@/utils/logTimestamp';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Button,
  Snackbar,
  Text,
  useTheme,
} from 'react-native-paper';

const initialSnapshot: HomeSnapshot = {
  today: 0,
  yesterday: 0,
  logs: [],
  weekly: [0, 0, 0, 0, 0, 0, 0],
  streak: 0,
  dailyTarget: 0,
  moneySaved: 0,
  lifetimeSavedCents: 0,
  currencyCode: detectCurrencyFromDevice(),
};

const LOAD_ERROR_MESSAGE = 'Your latest numbers could not be loaded.';
const LOGGED_MESSAGE = 'Recorded without judgment. Your plan continues.';
const EARLIEST_LOG_DATE = new Date(MIN_LOG_TIMESTAMP_MS);
// Lets the trigger sheet finish sliding away before the picker modal opens.
const PICKER_OPEN_DELAY_MS = 260;

function backdatedLabel(timestamp: number) {
  const date = new Date(timestamp);
  const day = date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return `Recorded for ${day}, ${timeLabel(timestamp)}.`;
}

function timeLabel(timestamp: number | string) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function HomePage() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [loading, setLoading] = useState(true);
  const [logging, setLogging] = useState(false);
  const [triggerVisible, setTriggerVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerNow, setPickerNow] = useState(() => new Date());
  const [pendingTrigger, setPendingTrigger] = useState<string>();
  const [undoLogId, setUndoLogId] = useState<number>();
  const [loggedMessage, setLoggedMessage] = useState(LOGGED_MESSAGE);
  const [errorMessage, setErrorMessage] = useState('');
  const loadRequestId = useRef(0);
  const loggingRef = useRef(false);
  const pickerTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(
    detectCurrencyFromDevice(),
  );

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    try {
      setLoading(true);
      const snapshot = await getHomeSnapshot();
      if (requestId !== loadRequestId.current) return;
      setCurrencyCode(snapshot.currencyCode);
      setSnapshot(snapshot);
    } catch (error) {
      console.error('Error loading Home:', error);
      if (requestId === loadRequestId.current) {
        setErrorMessage(LOAD_ERROR_MESSAGE);
      }
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, []);

  useLiveRefresh(load);

  const weeklyTotal = useMemo(
    () => snapshot.weekly.reduce((sum, value) => sum + value, 0),
    [snapshot.weekly],
  );
  const progress =
    snapshot.dailyTarget > 0
      ? snapshot.today / snapshot.dailyTarget
      : snapshot.today > 0
        ? 1
        : 0;
  const supportiveCopy =
    snapshot.today === 0
      ? 'A fresh day. Take it one choice at a time.'
      : snapshot.dailyTarget > 0 && snapshot.today <= snapshot.dailyTarget
        ? 'You are still within today’s plan.'
        : 'Recorded without judgment. Your plan continues.';

  const handleLog = useCallback(
    async (trigger?: string, timestamp?: number) => {
      if (loggingRef.current) return;
      loggingRef.current = true;
      try {
        setLogging(true);
        const result = await logSmokingEvent(trigger ? [trigger] : [], {
          timestamp,
        });
        setTriggerVisible(false);
        setPickerVisible(false);
        if (result.success) {
          setErrorMessage('');
          // A backdated log isn't in today's activity, so say where it went.
          setLoggedMessage(
            timestamp !== undefined &&
              !isSameLocalDay(new Date(timestamp), new Date())
              ? backdatedLabel(timestamp)
              : LOGGED_MESSAGE,
          );
          setUndoLogId(result.logId);
          // Refreshes this screen (useLiveRefresh) and the widgets.
          emitDataChange('history');
        } else {
          setUndoLogId(undefined);
          setErrorMessage('That was not recorded. Please try again.');
        }
      } finally {
        loggingRef.current = false;
        setLogging(false);
      }
    },
    [],
  );

  const handlePickDateTime = useCallback((trigger?: string) => {
    setPendingTrigger(trigger);
    setPickerNow(new Date());
    setTriggerVisible(false);
    clearTimeout(pickerTimer.current);
    pickerTimer.current = setTimeout(
      () => setPickerVisible(true),
      PICKER_OPEN_DELAY_MS,
    );
  }, []);

  useEffect(() => () => clearTimeout(pickerTimer.current), []);

  return (
    <>
      <ScreenContainer>
        <ScreenHeader
          title='Today'
          subtitle={new Date().toLocaleDateString([], {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
          action={
            <View style={[styles.avatar, { backgroundColor: theme.colors.primaryContainer }]}>
              <AppSymbol name='leaf' size={22} color={theme.colors.primary} />
            </View>
          }
        />

        <Animated.View entering={FadeInDown.duration(260)}>
          <PremiumCard
            style={[
              styles.hero,
              { backgroundColor: theme.colors.primaryContainer },
            ]}
          >
            <View style={styles.heroRow}>
              <ProgressRing
                progress={progress}
                size={126}
                accessibilityLabel={`${snapshot.today} of ${snapshot.dailyTarget || 'no'} daily target`}
              >
                <Text variant='displaySmall' style={styles.heroNumber}>
                  <AnimatedNumber value={snapshot.today} />
                </Text>
                <Text variant='labelMedium'>
                  of {snapshot.dailyTarget || '—'}
                </Text>
              </ProgressRing>
              <View style={styles.heroCopy}>
                <Text variant='titleLarge' style={styles.heroTitle}>
                  Your daily rhythm
                </Text>
                <Text
                  variant='bodyMedium'
                  style={{ color: theme.colors.onSurfaceVariant }}
                >
                  {supportiveCopy}
                </Text>
                <View style={styles.smokeFreeRow}>
                  <AppSymbol
                    name='weather-sunset-up'
                    size={18}
                    color={theme.colors.primary}
                  />
                  <Text variant='labelLarge'>
                    {snapshot.streak} smoke-free day{snapshot.streak === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>
            </View>
          </PremiumCard>
        </Animated.View>

        <View style={styles.actions}>
          <Button
            mode='contained'
            icon={appSymbolSource('lifebuoy')}
            style={styles.action}
            contentStyle={styles.actionContent}
            onPress={() => router.push('/(tabs)/rescue')}
          >
            I&apos;m craving
          </Button>
          <Button
            mode='outlined'
            icon={appSymbolSource('plus')}
            style={styles.action}
            contentStyle={styles.actionContent}
            loading={logging}
            disabled={loading || logging}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setTriggerVisible(true);
            }}
          >
            I smoked
          </Button>
        </View>

        <View style={styles.metrics}>
          <MetricCard
            label='Current streak'
            value={snapshot.streak}
            unit='days'
            icon='fire'
            tone='success'
            accessibilityLabel={`${snapshot.streak} day smoke-free streak`}
          />
          <MetricCard
            label='Saved today'
            value={formatMoney(snapshot.moneySaved, currencyCode, {
              compact: true,
            })}
            icon='wallet-outline'
            tone='success'
            trend={
              snapshot.lifetimeSavedCents > 0
                ? {
                    direction: 'up',
                    label: `${formatMoneyFromCents(snapshot.lifetimeSavedCents, currencyCode, {
                      compact: true,
                    })} total`,
                  }
                : undefined
            }
            accessibilityLabel={`${formatMoney(snapshot.moneySaved, currencyCode, {
              compact: true,
            })} saved today${
              snapshot.lifetimeSavedCents > 0
                ? `, ${formatMoneyFromCents(snapshot.lifetimeSavedCents, currencyCode, {
                    compact: true,
                  })} saved in total`
                : ''
            }`}
          />
        </View>

        <SectionHeader
          title='Recent activity'
          subtitle='Your latest recorded moments'
          action={<Button compact onPress={() => router.push('/history')}>History</Button>}
        />
        <PremiumCard>
          {snapshot.logs.length === 0 ? (
            <Text style={{ color: theme.colors.onSurfaceVariant }}>
              Nothing recorded today. Your activity will appear here.
            </Text>
          ) : (
            snapshot.logs.slice(-3).reverse().map((log, index) => (
              <View
                key={log.id}
                style={[
                  styles.activityRow,
                  index > 0 && { borderTopColor: theme.colors.outlineVariant, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <View style={[styles.activityIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                  <AppSymbol
                    name='clock-outline'
                    size={18}
                    color={theme.colors.onSurfaceVariant}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant='titleSmall'>Cigarette recorded</Text>
                  <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                    {timeLabel(log.timestamp)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </PremiumCard>

        <SectionHeader title='This week' subtitle='A gentle view of your pattern' />
        <PremiumCard>
          <View style={styles.insightRow}>
            <View>
              <Text variant='displaySmall' style={styles.insightNumber}>{weeklyTotal}</Text>
              <Text style={{ color: theme.colors.onSurfaceVariant }}>recorded this week</Text>
            </View>
            <View style={[styles.insightIcon, { backgroundColor: theme.colors.secondaryContainer }]}>
              <AppSymbol
                name='chart-timeline-variant'
                size={26}
                color={theme.colors.secondary}
              />
            </View>
          </View>
          <Button mode='text' onPress={() => router.push('/(tabs)/stats')}>
            Explore your progress
          </Button>
        </PremiumCard>
      </ScreenContainer>

      <TriggerBottomSheet
        loading={logging}
        visible={triggerVisible}
        onDismiss={() => setTriggerVisible(false)}
        onPickDateTime={handlePickDateTime}
        onSelect={(trigger) => void handleLog(trigger)}
      />
      <DatePickerSheet
        withTime
        confirmLabel='Log cigarette'
        maximumDate={pickerNow}
        minimumDate={EARLIEST_LOG_DATE}
        onConfirm={(date) => void handleLog(pendingTrigger, date.getTime())}
        onDismiss={() => setPickerVisible(false)}
        selectionLabel='Logging for'
        subtitle='Pick the day and time you smoked.'
        title='When did you smoke?'
        value={pickerNow}
        visible={pickerVisible}
      />
      <Snackbar
        visible={typeof undoLogId === 'number'}
        duration={5000}
        onDismiss={() => setUndoLogId(undefined)}
        style={styles.snackbar}
        wrapperStyle={[
          styles.snackbarWrapper,
          { bottom: Math.max(insets.bottom, 12) + 74 },
        ]}
        action={{
          label: 'Undo',
          onPress: async () => {
            if (undoLogId) {
              const result = await deleteSmokingLog(undoLogId);
              setUndoLogId(undefined);
              if (result.success) {
                emitDataChange('history');
              } else {
                setErrorMessage('That entry could not be removed. You can delete it in History.');
              }
            }
          },
        }}
      >
        {loggedMessage}
      </Snackbar>
      <Snackbar
        visible={errorMessage !== ''}
        duration={7000}
        onDismiss={() => setErrorMessage('')}
        style={styles.snackbar}
        wrapperStyle={[
          styles.snackbarWrapper,
          { bottom: Math.max(insets.bottom, 12) + 74 },
        ]}
        action={
          errorMessage === LOAD_ERROR_MESSAGE
            ? { label: 'Refresh', onPress: () => void load() }
            : undefined
        }
      >
        {errorMessage}
      </Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { overflow: 'hidden' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  heroNumber: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  heroCopy: { flex: 1, gap: 8 },
  heroTitle: { fontWeight: '700' },
  smokeFreeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  action: { flex: 1, borderRadius: 14 },
  actionContent: { minHeight: 52 },
  metrics: { flexDirection: 'row', gap: 12, marginTop: 12 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  activityIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  insightRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  insightNumber: { fontWeight: '800' },
  insightIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  snackbar: {
    borderRadius: 16,
  },
  snackbarWrapper: {
    elevation: 24,
    zIndex: 100,
  },
});
