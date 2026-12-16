import {
  completeCravingSession,
  countAllRescueSessions,
  FREE_RESCUE_SESSION_LIMIT,
  getIncompleteCravingSession,
  getRecommendedStrategy,
  startCravingSession,
} from '@/services/cravingService';
import { getHomeSnapshot } from '@/services/homeSnapshotService';
import type { PlantSnapshot } from '@/services/plantService';
import type { CopingStrategy } from '@/services/types';
import { resolveRescueAnswer, type RescueAnswer } from '@/utils/rescueOutcome';
import { haptics } from '@/utils/haptics';
import { PlantView } from '@/components/PlantView';
import {
  Appear,
  PremiumCard,
  ProgressRing,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  Segmented,
} from '@/components/ui';
import { AppSymbol, appSymbolSource, type AppSymbolName } from '@/components/AppSymbol';
import { resolveFeatureAccess } from '@/services/accessService';
import { useAppMotion } from '@/hooks/useAppMotion';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { AppTheme } from '@/theme';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  Button,
  Text,
  TouchableRipple,
  useTheme,
} from 'react-native-paper';

// Values are stored and used for learning. Only the labels are for display.
const triggers: { value: string; label: string; icon: AppSymbolName }[] = [
  { value: 'stress', label: 'Stress', icon: 'lightning-bolt' },
  { value: 'coffee', label: 'Coffee', icon: 'coffee' },
  { value: 'boredom', label: 'Boredom', icon: 'clock-outline' },
  { value: 'after meals', label: 'After meals', icon: 'silverware-fork-knife' },
  { value: 'anxiety', label: 'Anxiety', icon: 'wind' },
];
const strategies: Record<
  CopingStrategy,
  { title: string; copy: string; icon: AppSymbolName }
> = {
  breathing: {
    title: 'Slow breathing',
    copy: 'Breathe in gently, then let the breath out for a little longer.',
    icon: 'wind',
  },
  walk: {
    title: 'Take a short walk',
    copy: 'Change your scene. Even a lap around the room helps.',
    icon: 'walk',
  },
  water: {
    title: 'Drink water',
    copy: 'Slow sips give your hands and mouth something to do.',
    icon: 'water-outline',
  },
  distraction: {
    title: 'Quick distraction',
    copy: 'Pick one small task and stay with it until the timer ends.',
    icon: 'sparkles',
  },
  urge_surfing: {
    title: 'Ride the urge',
    copy: 'Notice it rise, peak and fade. You don’t have to act on it.',
    icon: 'chart-line-variant',
  },
  custom: {
    title: 'My own strategy',
    copy: 'Do the thing that has helped you before.',
    icon: 'heart-outline',
  },
};
const answers: { value: RescueAnswer; title: string; copy: string }[] = [
  { value: 'gone', title: 'Gone', copy: 'It passed completely' },
  { value: 'much_weaker', title: 'Much weaker', copy: 'Barely there' },
  { value: 'bit_weaker', title: 'A bit weaker', copy: 'Still noticeable' },
  { value: 'same', title: 'About the same', copy: 'Still strong, but you waited' },
];
const headings = {
  'check-in': ['Rescue', 'Ride out the craving'],
  timer: ['Breathe', 'The urge will rise, peak and fade'],
  outcome: ['Check in', 'How is the craving now?'],
  complete: ['Check-in complete', ''],
} as const;
const BREATH_IN_SECONDS = 4;
const BREATH_OUT_SECONDS = 6;
const stepIndex = { 'check-in': 0, timer: 1, outcome: 2, complete: 3 } as const;
const intensityOptions = [2, 4, 6, 8, 10];
type Step = keyof typeof stepIndex;

export default function RescuePage() {
  const theme = useTheme<AppTheme>();
  const { reduceMotion } = useAppMotion();
  const [step, setStep] = useState<Step>('check-in');
  const [trigger, setTrigger] = useState('stress');
  const [intensity, setIntensity] = useState('6');
  const [duration, setDuration] = useState('180');
  const [strategy, setStrategy] = useState<CopingStrategy>('breathing');
  const [sessionId, setSessionId] = useState<number>();
  const [remaining, setRemaining] = useState(180);
  const [paused, setPaused] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [smoked, setSmoked] = useState(false);
  const [plant, setPlant] = useState<PlantSnapshot | null>(null);
  const [waterKey, setWaterKey] = useState(0);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const breathing = useSharedValue(1);

  useEffect(() => {
    getRecommendedStrategy(trigger)
      .then(setStrategy)
      .catch(() => setStrategy('breathing'));
  }, [trigger]);

  useEffect(() => {
    getIncompleteCravingSession()
      .then((session) => {
        if (!session) return;
        setSessionId(session.id);
        setTrigger(session.trigger ?? 'stress');
        setIntensity(String(session.intensityBefore ?? 5));
        setDuration(String(session.selectedDurationSeconds));
        const elapsed = Math.floor((Date.now() - session.startedAt) / 1000);
        setRemaining(Math.max(0, session.selectedDurationSeconds - elapsed));
        setPaused(true);
        setStep('timer');
      })
      .catch((error) =>
        console.error('Error restoring rescue session:', error),
      );
  }, []);

  useEffect(() => {
    if (step !== 'timer' || paused || remaining <= 0) return;
    const timer = setInterval(
      () => setRemaining((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [paused, remaining, step]);

  useEffect(() => {
    if (step === 'timer' && !paused && !reduceMotion) {
      const easing = Easing.inOut(Easing.sin);
      breathing.value = 0.74;
      breathing.value = withRepeat(
        withSequence(
          withTiming(1, { duration: BREATH_IN_SECONDS * 1000, easing }),
          withTiming(0.74, { duration: BREATH_OUT_SECONDS * 1000, easing }),
        ),
        -1,
      );
    } else {
      breathing.value = withTiming(0.88);
    }
  }, [breathing, paused, reduceMotion, step]);

  const breathingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathing.value }],
  }));

  const begin = useCallback(async () => {
    try {
      setErrorMessage('');
      const [access, used] = await Promise.all([
        resolveFeatureAccess(),
        countAllRescueSessions(),
      ]);
      if (!access.canUseUnlimitedRescue && used >= FREE_RESCUE_SESSION_LIMIT) {
        router.push('/?paywall=true&placement=feature');
        return;
      }
      const seconds = Number(duration);
      const result = await startCravingSession({
        trigger,
        intensity: Number(intensity),
        durationSeconds: seconds,
        strategy,
      });
      if (!result.success) throw result.error;
      setSessionId(result.data.id);
      setRemaining(seconds);
      setPaused(false);
      setStep('timer');
      haptics.tap();
    } catch (error) {
      console.error('Error starting Rescue:', error);
      setErrorMessage('Rescue could not start. Please try again.');
    }
  }, [duration, intensity, strategy, trigger]);

  const finish = useCallback(
    async (answer: RescueAnswer) => {
      if (!sessionId) return;
      const { outcome, intensityAfter } = resolveRescueAnswer(
        answer,
        Number(intensity),
      );
      setFinishing(true);
      const result = await completeCravingSession({
        id: sessionId,
        intensityAfter,
        outcome,
      });
      setFinishing(false);
      if (!result.success) {
        setErrorMessage('This check-in could not be saved. Please try again.');
        return;
      }
      setErrorMessage('');
      setSmoked(outcome === 'smoked');
      setMessage(
        outcome === 'resisted'
          ? 'You made space between the urge and the action.'
          : outcome === 'delayed'
            ? 'Delaying is meaningful progress.'
            : 'Recorded without judgment. Your plan continues.',
      );
      setStep('complete');
      if (outcome !== 'smoked') {
        haptics.success();
        setWaterKey((key) => key + 1);
      }
      // Only decorates the last step; the result is already saved.
      getHomeSnapshot()
        .then((snapshot) => setPlant(snapshot.plant))
        .catch((error) => console.error('Error loading plant:', error));
    },
    [intensity, sessionId],
  );

  const reset = () => {
    setStep('check-in');
    setSessionId(undefined);
    setPaused(false);
    setErrorMessage('');
    setPlant(null);
  };

  const elapsed = Math.max(0, Number(duration) - remaining);
  const breathingIn =
    elapsed % (BREATH_IN_SECONDS + BREATH_OUT_SECONDS) < BREATH_IN_SECONDS;
  const [heading, headingCopy] = headings[step];

  return (
    <ScreenContainer>
      <ScreenHeader title={heading} subtitle={headingCopy || undefined} />
      <View
        accessible
        accessibilityLabel={`Step ${stepIndex[step] + 1} of 4`}
        style={styles.stepTrack}
      >
        {Object.keys(stepIndex).map((key, index) => (
          <View
            key={key}
            style={[
              styles.stepBar,
              {
                backgroundColor:
                  index <= stepIndex[step]
                    ? theme.colors.primary
                    : theme.colors.surfaceVariant,
              },
            ]}
          />
        ))}
      </View>

      {errorMessage ? (
        <Text style={[styles.error, { color: theme.colors.error }]}>
          {errorMessage}
        </Text>
      ) : null}

      <Appear key={step} slide={24}>
        {step === 'check-in' && (
          <>
            <SectionHeader title='What is behind this urge?' />
            <View accessibilityRole='radiogroup' style={styles.chips}>
              {triggers.map((item) => {
                const selected = trigger === item.value;
                const color = selected ? theme.colors.onPrimary : theme.colors.onSurface;
                return (
                  <TouchableRipple
                    accessibilityRole='radio'
                    accessibilityState={{ checked: selected }}
                    borderless
                    // Theme in key: Android ripple hosts don't repaint
                    // colors on theme change until pressed.
                    key={`${item.value}-${theme.dark ? 'dark' : 'light'}`}
                    onPress={() => {
                      haptics.select();
                      setTrigger(item.value);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? theme.colors.primary
                          : theme.colors.surface,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.outlineVariant,
                      },
                    ]}
                  >
                    <View style={styles.chipContent}>
                      <AppSymbol name={item.icon} size={17} color={color} />
                      <Text variant='labelLarge' style={{ color }}>
                        {item.label}
                      </Text>
                    </View>
                  </TouchableRipple>
                );
              })}
            </View>

            <SectionHeader title='How strong is it?' />
            <View
              accessibilityLabel={`Craving intensity ${intensity} out of 10`}
              accessibilityRole='radiogroup'
              style={styles.intensityRow}
            >
              {intensityOptions.map((value) => {
                const selected = intensity === String(value);
                const selectedColor =
                  value >= 8 ? theme.appColors.warning : theme.colors.primary;
                return (
                  <TouchableRipple
                    accessibilityLabel={`${value} out of 10`}
                    accessibilityRole='radio'
                    accessibilityState={{ checked: selected }}
                    borderless
                    key={`${value}-${theme.dark ? 'dark' : 'light'}`}
                    onPress={() => {
                      haptics.select();
                      setIntensity(String(value));
                    }}
                    style={[
                      styles.intensityButton,
                      {
                        backgroundColor: selected
                          ? selectedColor
                          : theme.colors.surface,
                        borderColor: selected
                          ? selectedColor
                          : theme.colors.outlineVariant,
                      },
                    ]}
                  >
                    <Text
                      variant='titleMedium'
                      style={{
                        color: selected
                          ? theme.colors.onPrimary
                          : theme.colors.onSurface,
                      }}
                    >
                      {value}
                    </Text>
                  </TouchableRipple>
                );
              })}
            </View>

            <PremiumCard
              style={[
                styles.recommendation,
                { backgroundColor: theme.colors.secondaryContainer },
              ]}
            >
              <View style={styles.recommendationRow}>
                <View
                  style={[
                    styles.recommendationIcon,
                    { backgroundColor: theme.colors.surface },
                  ]}
                >
                  <AppSymbol
                    name={strategies[strategy].icon}
                    size={24}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.flex}>
                  <Text
                    variant='bodySmall'
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    Try this instead
                  </Text>
                  <Text variant='titleMedium'>{strategies[strategy].title}</Text>
                  <Text
                    variant='bodySmall'
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {strategies[strategy].copy}
                  </Text>
                </View>
              </View>
            </PremiumCard>

            <SectionHeader title='Ride it out for' />
            <Segmented
              onChange={setDuration}
              options={[
                { value: '180', label: '3 minutes' },
                { value: '300', label: '5 minutes' },
              ]}
              value={duration}
            />
            <Button
              contentStyle={styles.button}
              icon={appSymbolSource('play', { filled: true })}
              mode='contained'
              onPress={begin}
              style={styles.primary}
            >
              Begin rescue
            </Button>
          </>
        )}

        {step === 'timer' && (
          <View style={styles.centerContent}>
            <ProgressRing
              progress={1 - remaining / Number(duration)}
              size={256}
              strokeWidth={9}
              accessibilityLabel={`${remaining} seconds remaining`}
            >
              <Animated.View
                style={[
                  styles.orb,
                  { backgroundColor: theme.colors.primaryContainer },
                  breathingStyle,
                ]}
              />
              <Text variant='labelLarge' style={{ color: theme.colors.primary }}>
                {paused ? 'Paused' : breathingIn ? 'Breathe in' : 'Breathe out'}
              </Text>
              <Text variant='displayMedium' style={styles.timer}>
                {Math.floor(remaining / 60)}:
                {String(remaining % 60).padStart(2, '0')}
              </Text>
            </ProgressRing>
            <Text
              style={[styles.guidance, { color: theme.colors.onSurfaceVariant }]}
            >
              {paused
                ? 'Resume when you feel ready.'
                : `${strategies[strategy].title}. ${strategies[strategy].copy}`}
            </Text>
            <View style={styles.timerActions}>
              <Button
                contentStyle={styles.button}
                mode='contained-tonal'
                icon={appSymbolSource(paused ? 'play' : 'pause', {
                  filled: true,
                })}
                onPress={() => setPaused((value) => !value)}
                style={styles.timerButton}
              >
                {paused ? 'Resume' : 'Pause'}
              </Button>
              <Button
                contentStyle={styles.button}
                mode='contained'
                onPress={() => setStep('outcome')}
                style={styles.timerButton}
              >
                {remaining === 0 ? 'Continue' : 'Finish early'}
              </Button>
            </View>
          </View>
        )}

        {step === 'outcome' && (
          <View style={styles.answers}>
            {answers.map((item) => (
              <TouchableRipple
                accessibilityRole='button'
                borderless
                disabled={finishing}
                key={`${item.value}-${theme.dark ? 'dark' : 'light'}`}
                onPress={() => void finish(item.value)}
                style={[styles.answer, { backgroundColor: theme.colors.surface }]}
              >
                <View style={styles.answerRow}>
                  <View style={styles.flex}>
                    <Text variant='titleMedium'>{item.title}</Text>
                    <Text
                      variant='bodySmall'
                      style={{ color: theme.colors.onSurfaceVariant }}
                    >
                      {item.copy}
                    </Text>
                  </View>
                  <AppSymbol
                    name='chevron-right'
                    size={20}
                    color={theme.colors.onSurfaceVariant}
                  />
                </View>
              </TouchableRipple>
            ))}
            <Button
              contentStyle={styles.button}
              disabled={finishing}
              mode='text'
              onPress={() => void finish('smoked')}
            >
              I smoked
            </Button>
          </View>
        )}

        {step === 'complete' && (
          <View style={styles.centerContent}>
            {plant ? (
              <PlantView
                size={210}
                stage={plant.model.stage.id}
                sway
                thirsty={plant.model.state === 'thirsty'}
                waterKey={smoked ? 0 : waterKey}
              />
            ) : (
              <View style={styles.plantSpace} />
            )}
            <Text variant='headlineSmall' style={styles.centered}>
              {smoked ? 'Recorded' : 'Urge survived'}
            </Text>
            <Text
              style={[styles.centered, { color: theme.colors.onSurfaceVariant }]}
            >
              {message}
            </Text>
            {smoked ? null : (
              <View
                style={[
                  styles.gain,
                  { backgroundColor: theme.colors.secondaryContainer },
                ]}
              >
                <AppSymbol name='flower' size={18} color={theme.appColors.bloom} />
                <Text variant='labelLarge'>+1 bloom on your plant</Text>
              </View>
            )}
            <View style={styles.timerActions}>
              <Button
                contentStyle={styles.button}
                mode='contained-tonal'
                onPress={() => {
                  reset();
                  router.push('/tree');
                }}
                style={styles.timerButton}
              >
                My plant
              </Button>
              <Button
                contentStyle={styles.button}
                mode='contained'
                onPress={() => {
                  reset();
                  router.navigate('/(tabs)/home');
                }}
                style={styles.timerButton}
              >
                Done
              </Button>
            </View>
          </View>
        )}
      </Appear>
      <Text
        variant='bodySmall'
        style={[styles.disclaimer, { color: theme.colors.onSurfaceVariant }]}
      >
        General behavioral support, not medical advice.
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stepTrack: { flexDirection: 'row', gap: 6 },
  stepBar: { flex: 1, height: 4, borderRadius: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 22, borderWidth: 1, minHeight: 44, overflow: 'hidden' },
  chipContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  intensityRow: { flexDirection: 'row', gap: 8, width: '100%' },
  intensityButton: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 56,
    minWidth: 0,
    overflow: 'hidden',
  },
  recommendation: { marginTop: 20 },
  recommendationRow: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  recommendationIcon: {
    alignItems: 'center',
    borderRadius: 16,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  button: { minHeight: 56 },
  primary: { borderRadius: 28, marginTop: 22 },
  centerContent: {
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 10,
    paddingTop: 24,
    width: '100%',
  },
  centered: { textAlign: 'center' },
  orb: {
    borderRadius: 110,
    bottom: 18,
    left: 18,
    position: 'absolute',
    right: 18,
    top: 18,
  },
  timer: { fontVariant: ['tabular-nums'] },
  guidance: {
    textAlign: 'center',
    marginVertical: 16,
    lineHeight: 22,
    maxWidth: 310,
  },
  timerActions: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  timerButton: { borderRadius: 28, flex: 1 },
  answers: { gap: 8, paddingTop: 20 },
  answer: { borderRadius: 20, overflow: 'hidden' },
  answerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 72,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  plantSpace: { height: 210 },
  gain: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  error: { marginTop: 12 },
  disclaimer: { textAlign: 'center', marginTop: 24 },
});
