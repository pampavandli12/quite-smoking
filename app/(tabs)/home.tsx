import { deleteSmokingLog, logSmokingEvent } from '@/db';
import type { CheckInStatus } from '@/db/plantQueries';
import { emitDataChange } from '@/services/dataEvents';
import { setHomeMomentVisible } from '@/services/homeMoments';
import {
  answerCheckIns,
  dismissNamePrompt,
  dismissPlantIntro,
  savePlantName,
  skipCheckInsThrough,
  type PlantSnapshot,
} from '@/services/plantService';
import TriggerBottomSheet from '@/components/TriggerBottomSheet';
import { AppSymbol, appSymbolSource } from '@/components/AppSymbol';
import { CelebrationHost } from '@/components/CelebrationHost';
import {
  CatchUpSheet,
  PlantIntroSheet,
  PlantNameSheet,
} from '@/components/PlantSheets';
import { PlantView } from '@/components/PlantView';
import {
  AnimatedNumber,
  AnimatedPressable,
  PremiumCard,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  SkeletonCard,
  StatTile,
  StatusPill,
} from '@/components/ui';
import { getHomeSnapshot, type HomeSnapshot } from '@/services/homeSnapshotService';
import { headingFont, type AppTheme } from '@/theme';
import {
  detectCurrencyFromDevice,
  formatMoney,
  type CurrencyCode,
} from '@/utils/currency';
import { addDays, toDayKey } from '@/utils/dayKey';
import { haptics } from '@/utils/haptics';
import { getNextGoal } from '@/utils/milestones';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
  currencyCode: detectCurrencyFromDevice(),
  motivation: null,
  hasPlan: false,
  plant: null,
};

const LOAD_ERROR_MESSAGE = 'Your latest numbers could not be loaded.';

function timeLabel(timestamp: number | string) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

function PlantHero({
  plant,
  animate,
  waterKey,
}: {
  plant: PlantSnapshot;
  animate: boolean;
  waterKey: number;
}) {
  const theme = useTheme<AppTheme>();
  const { model } = plant;
  const thirsty = model.state === 'thirsty';
  const name = plant.name ?? 'Your plant';
  const next = model.nextStage
    ? `${plural(model.goodDaysToNext, 'good day')} to ${model.nextStage.name}`
    : 'Fully grown. Keep it blooming.';
  return (
    <AnimatedPressable
      accessibilityHint='Opens your plant’s journey'
      accessibilityLabel={`${name}, ${model.stage.name}. ${plural(
        model.goodDays,
        'good day',
      )}. ${next}${thirsty ? '. Thirsty today' : ''}`}
      accessibilityRole='button'
      onPress={() => router.push('/tree')}
    >
      <LinearGradient
        colors={[theme.appColors.plantTop, theme.appColors.plantBottom]}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <StatusPill
            label={thirsty ? 'Thirsty today' : model.stage.name}
            tone={thirsty ? 'warning' : 'success'}
          />
          <View style={styles.blooms}>
            <AppSymbol name='flower' size={18} color={theme.appColors.bloom} />
            <Text variant='labelLarge'>{plural(model.blooms, 'bloom')}</Text>
          </View>
        </View>
        <PlantView
          size={186}
          stage={model.stage.id}
          sway={animate}
          thirsty={thirsty}
          waterKey={waterKey}
        />
        <Text
          maxFontSizeMultiplier={1.3}
          style={[styles.heroNumber, { color: theme.colors.onPrimaryContainer }]}
        >
          <AnimatedNumber value={model.goodDays} />
        </Text>
        <Text variant='bodyLarge' style={{ color: theme.colors.onSurfaceVariant }}>
          {model.goodDays === 1 ? 'good day' : 'good days'}
          {plant.name ? ` with ${plant.name}` : ''}
        </Text>
        <View style={styles.heroProgress}>
          <ProgressBar progress={model.progress} />
          <Text
            variant='bodySmall'
            style={[styles.heroNext, { color: theme.colors.onSurfaceVariant }]}
          >
            {next}
          </Text>
        </View>
      </LinearGradient>
    </AnimatedPressable>
  );
}

export default function HomePage() {
  const theme = useTheme<AppTheme>();
  const insets = useSafeAreaInsets();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const isFocused = useIsFocused();
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [waterKey, setWaterKey] = useState(0);
  const [notice, setNotice] = useState('');
  const [answering, setAnswering] = useState(false);
  const [nameVisible, setNameVisible] = useState(false);
  const [catchUpDismissed, setCatchUpDismissed] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [logging, setLogging] = useState(false);
  const [triggerVisible, setTriggerVisible] = useState(false);
  const [undoLogId, setUndoLogId] = useState<number>();
  const [errorMessage, setErrorMessage] = useState('');
  const loadRequestId = useRef(0);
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
      setLoaded(true);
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

  const { plant } = snapshot;
  const thirsty = plant?.model.state === 'thirsty';
  const yesterdayKey = addDays(toDayKey(Date.now()), -1);
  const unanswered = plant?.model.unansweredDays ?? [];
  const asksYesterday = unanswered.at(-1) === yesterdayKey;
  const needsCatchUp = asksYesterday && unanswered.length > 1;
  const introVisible = isFocused && plant?.showIntro === true;
  const catchUpVisible =
    isFocused && needsCatchUp && !introVisible && !catchUpDismissed && !celebrating;
  const goal = plant ? getNextGoal(plant.model, currencyCode) : null;
  const overTarget = snapshot.dailyTarget > 0 && snapshot.today > snapshot.dailyTarget;

  const momentVisible =
    celebrating || introVisible || catchUpVisible || (isFocused && nameVisible);
  useEffect(() => {
    setHomeMomentVisible(momentVisible);
    return () => setHomeMomentVisible(false);
  }, [momentVisible]);

  const answer = async (answers: { day: string; status: CheckInStatus }[]) => {
    setAnswering(true);
    const result = await answerCheckIns(answers);
    setAnswering(false);
    if (!result.success) {
      setErrorMessage('Your check-in could not be saved. Please try again.');
      return;
    }
    if (answers.some((item) => item.status === 'on_track')) {
      haptics.tap();
      setWaterKey((key) => key + 1);
      setNotice(
        answers.length === 1 ? 'Watered. Yesterday counts.' : 'Watered. Thanks for checking in.',
      );
    } else {
      setNotice('Thanks for being honest. Your plant keeps everything it has grown.');
    }
  };

  const saveName = async (name: string) => {
    setNameVisible(false);
    const result = await savePlantName(name);
    if (!result.success) {
      setErrorMessage('The name could not be saved. Please try again.');
    }
  };

  const handleLog = useCallback(
    async (trigger?: string) => {
      try {
        setLogging(true);
        const result = await logSmokingEvent(trigger ? [trigger] : []);
        setTriggerVisible(false);
        if (result.success) {
          setErrorMessage('');
          setUndoLogId(result.logId);
          // Refreshes this screen (useLiveRefresh) and the widgets.
          emitDataChange('history');
        } else {
          setUndoLogId(undefined);
          setErrorMessage('That was not recorded. Please try again.');
        }
      } finally {
        setLogging(false);
      }
    },
    [],
  );

  const contextCard = !plant ? null : thirsty ? (
    <PremiumCard
      style={[styles.gap, { backgroundColor: theme.appColors.warningContainer }]}
    >
      <Text variant='titleMedium'>Your progress isn’t erased</Text>
      <Text variant='bodyMedium' style={styles.cardCopy}>
        {plant.name ?? 'Your plant'} keeps all {plural(plant.model.goodDays, 'good day')}.
        Tomorrow is a new one.
      </Text>
      <Button
        mode='contained-tonal'
        onPress={() => router.push('/(tabs)/rescue')}
        style={styles.cardButton}
      >
        Start a Rescue
      </Button>
    </PremiumCard>
  ) : asksYesterday ? (
    <PremiumCard style={styles.gap}>
      <Text variant='titleMedium'>
        {needsCatchUp ? `${unanswered.length} days to check in` : 'How did yesterday go?'}
      </Text>
      <Text
        variant='bodyMedium'
        style={[styles.cardCopy, { color: theme.colors.onSurfaceVariant }]}
      >
        {needsCatchUp
          ? 'Tell us how they went so your plant can grow.'
          : 'A day on track waters your plant.'}
      </Text>
      {needsCatchUp ? (
        <Button
          mode='contained'
          onPress={() => setCatchUpDismissed(false)}
          style={styles.cardButton}
        >
          Check in
        </Button>
      ) : (
        <View style={styles.cardActions}>
          <Button
            disabled={answering}
            mode='contained'
            onPress={() => void answer([{ day: yesterdayKey, status: 'on_track' }])}
            style={styles.action}
          >
            On track
          </Button>
          <Button
            disabled={answering}
            mode='contained-tonal'
            onPress={() => void answer([{ day: yesterdayKey, status: 'had_more' }])}
            style={styles.action}
          >
            Had a few more
          </Button>
        </View>
      )}
    </PremiumCard>
  ) : plant.showNamePrompt ? (
    <PremiumCard style={styles.gap}>
      <Text variant='titleMedium'>Give your plant a name</Text>
      <Text
        variant='bodyMedium'
        style={[styles.cardCopy, { color: theme.colors.onSurfaceVariant }]}
      >
        Someone or something you’re doing this for.
      </Text>
      <View style={styles.cardActions}>
        <Button mode='contained' onPress={() => setNameVisible(true)} style={styles.action}>
          Name it
        </Button>
        <Button mode='text' onPress={() => void dismissNamePrompt()} style={styles.action}>
          Not now
        </Button>
      </View>
    </PremiumCard>
  ) : null;

  return (
    <>
      <ScreenContainer>
        <ScreenHeader
          title={greeting()}
          subtitle={new Date().toLocaleDateString([], {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
          action={
            <AnimatedPressable
              accessibilityLabel='Open your plant’s journey'
              accessibilityRole='button'
              onPress={() => router.push('/tree')}
              style={[styles.avatar, { backgroundColor: theme.colors.primaryContainer }]}
            >
              <AppSymbol name='leaf' size={22} color={theme.colors.primary} />
            </AnimatedPressable>
          }
        />

        {plant ? (
          <PlantHero animate={isFocused} plant={plant} waterKey={waterKey} />
        ) : loaded ? (
          <PremiumCard>
            <Text variant='titleMedium'>Your plant is resting</Text>
            <Text
              variant='bodyMedium'
              style={[styles.cardCopy, { color: theme.colors.onSurfaceVariant }]}
            >
              It could not be loaded just now. Your records are safe and everything else works.
            </Text>
          </PremiumCard>
        ) : (
          <SkeletonCard />
        )}

        {contextCard}

        <View style={styles.tiles}>
          <StatTile
            accessibilityLabel={`${snapshot.streak} day smoke-free streak`}
            icon='fire'
            label='Smoke-free streak'
            value={plural(snapshot.streak, 'day')}
          />
          {plant ? (
            <>
              <StatTile
                accessibilityLabel={`${plant.model.avoidedTotal} cigarettes avoided in total`}
                icon='lightning-bolt'
                label='Avoided'
                value={plant.model.avoidedTotal.toLocaleString()}
              />
              <StatTile
                accessibilityLabel={`${formatMoney(plant.model.savedTotalCents / 100, currencyCode, { compact: true })} saved in total`}
                icon='wallet-outline'
                label='Saved in total'
                value={formatMoney(plant.model.savedTotalCents / 100, currencyCode, {
                  compact: true,
                })}
              />
            </>
          ) : null}
        </View>

        <PremiumCard style={styles.gapSmall}>
          <View style={styles.today}>
            <View
              accessible
              accessibilityLabel={`${snapshot.today} of ${snapshot.dailyTarget || 'no'} daily target`}
              style={styles.todayItem}
            >
              <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                Smoked today
              </Text>
              <Text
                variant='titleLarge'
                style={overTarget && { color: theme.appColors.warning }}
              >
                <AnimatedNumber value={snapshot.today} />
                <Text
                  variant='bodyMedium'
                  style={{ color: theme.colors.onSurfaceVariant, lineHeight: undefined }}
                >
                  {snapshot.hasPlan
                    ? ` of ${snapshot.dailyTarget}`
                    : snapshot.dailyTarget
                      ? ` · usually ${snapshot.dailyTarget}`
                      : ''}
                </Text>
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />
            <View style={styles.todayItem}>
              <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                Saved today
              </Text>
              <Text variant='titleLarge'>
                {formatMoney(snapshot.moneySaved, currencyCode, { compact: true })}
              </Text>
            </View>
          </View>
        </PremiumCard>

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
            mode='contained-tonal'
            icon={appSymbolSource('plus')}
            style={styles.action}
            contentStyle={styles.actionContent}
            loading={logging}
            disabled={loading || logging}
            onPress={() => {
              haptics.tap();
              setTriggerVisible(true);
            }}
          >
            I smoked
          </Button>
        </View>

        {snapshot.motivation ? (
          <PremiumCard style={styles.gap}>
            <View style={styles.reasonHeading}>
              <AppSymbol name='heart-outline' size={16} color={theme.colors.primary} />
              <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                Why you started
              </Text>
            </View>
            <Text variant='titleMedium' style={styles.cardCopy}>
              {snapshot.motivation}
            </Text>
          </PremiumCard>
        ) : null}

        {goal ? (
          <PremiumCard style={styles.gap}>
            <View style={styles.goal}>
              <View style={[styles.activityIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <AppSymbol name='trophy' size={20} color={theme.colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text variant='titleSmall'>
                  {goal.kind === 'money'
                    ? `${formatMoney(goal.target, currencyCode, { compact: true })} saved`
                    : `${plural(goal.target, 'craving')} beaten`}
                </Text>
                <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                  {goal.kind === 'money'
                    ? formatMoney(goal.remaining, currencyCode, { compact: true })
                    : goal.remaining}{' '}
                  to go
                </Text>
              </View>
            </View>
            <ProgressBar accessibilityLabel='Next milestone' progress={goal.progress} />
          </PremiumCard>
        ) : null}

        <SectionHeader
          title='Recent activity'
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
                <View style={styles.flex}>
                  <Text variant='titleSmall'>Cigarette recorded</Text>
                  <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
                    {timeLabel(log.timestamp)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </PremiumCard>
      </ScreenContainer>

      {plant ? (
        <PlantIntroSheet
          onDone={() => void dismissPlantIntro()}
          plant={plant}
          visible={introVisible}
        />
      ) : null}
      {unanswered.length > 1 ? (
        <CatchUpSheet
          days={unanswered}
          onAnswer={(answers) => void answer(answers)}
          onDismiss={() => setCatchUpDismissed(true)}
          onSkip={() => void skipCheckInsThrough(yesterdayKey)}
          saving={answering}
          visible={catchUpVisible}
        />
      ) : null}
      <PlantNameSheet
        initialName={plant?.name ?? null}
        onDismiss={() => setNameVisible(false)}
        onSave={(name) => void saveName(name)}
        visible={isFocused && nameVisible}
      />
      <CelebrationHost
        blocked={
          !isFocused ||
          loading ||
          introVisible ||
          catchUpVisible ||
          nameVisible ||
          triggerVisible
        }
        currencyCode={currencyCode}
        onVisibleChange={setCelebrating}
        plant={plant}
      />
      <TriggerBottomSheet
        loading={logging}
        visible={triggerVisible}
        onDismiss={() => setTriggerVisible(false)}
        onSelect={handleLog}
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
        Recorded without judgment. Your plan continues.
      </Snackbar>
      <Snackbar
        visible={notice !== ''}
        duration={3000}
        onDismiss={() => setNotice('')}
        style={styles.snackbar}
        wrapperStyle={[
          styles.snackbarWrapper,
          { bottom: Math.max(insets.bottom, 12) + 74 },
        ]}
      >
        {notice}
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
  flex: { flex: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', borderRadius: 32, overflow: 'hidden', padding: 16 },
  heroTop: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  blooms: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  heroNumber: {
    fontFamily: headingFont.extraBold,
    fontSize: 56,
    fontVariant: ['tabular-nums'],
    lineHeight: 64,
  },
  heroProgress: { marginTop: 14, maxWidth: 280, width: '100%' },
  heroNext: { marginTop: 8, textAlign: 'center' },
  gap: { marginTop: 12 },
  gapSmall: { marginTop: 8 },
  cardCopy: { marginTop: 4 },
  cardButton: { alignSelf: 'flex-start', marginTop: 12 },
  cardActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 12 },
  today: { alignItems: 'center', flexDirection: 'row' },
  todayItem: { alignItems: 'center', flex: 1, gap: 2 },
  divider: { height: 36, width: 1 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  action: { flex: 1, borderRadius: 28 },
  actionContent: { minHeight: 56 },
  reasonHeading: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  goal: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 12 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  activityIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  snackbar: {
    borderRadius: 16,
  },
  snackbarWrapper: {
    elevation: 24,
    zIndex: 100,
  },
});
