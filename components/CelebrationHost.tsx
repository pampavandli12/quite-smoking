import { AppSymbol, type AppSymbolName } from '@/components/AppSymbol';
import { Confetti } from '@/components/Confetti';
import { PlantView } from '@/components/PlantView';
import { AnimatedNumber, BottomSheet, ProgressRing } from '@/components/ui';
import { useAppMotion } from '@/hooks/useAppMotion';
import {
  getCelebrationSession,
  recordCelebrationShown,
} from '@/services/homeMoments';
import { celebrate, type PlantSnapshot } from '@/services/plantService';
import { maybeRequestReview } from '@/services/reviewService';
import { headingFont, type AppTheme } from '@/theme';
import { formatMoney, type CurrencyCode } from '@/utils/currency';
import { haptics } from '@/utils/haptics';
import {
  planCelebrations,
  type Milestone,
  type ReachedMilestone,
} from '@/utils/milestones';
import { PLANT_STAGES } from '@/utils/plant';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DAY_MS = 86_400_000;
const GROW_DELAY = 1100;

type Active = ReachedMilestone & { milestone: Milestone; away: boolean };
type MediumMilestone = Exclude<Milestone, { kind: 'stage' }>;

function mediumCopy(
  milestone: MediumMilestone,
  plantName: string,
  currencyCode: CurrencyCode,
): { icon: AppSymbolName; title: string; body: string } {
  switch (milestone.kind) {
    case 'money':
      return {
        icon: 'wallet-outline',
        title: `${formatMoney(milestone.amount, currencyCode, { compact: true })} saved`,
        body: 'That’s money that stayed in your pocket instead of going up in smoke.',
      };
    case 'cravings':
      return milestone.count === 1
        ? {
            icon: 'lifebuoy',
            title: 'Your first craving beaten',
            body: 'You rode it out. That is how it starts.',
          }
        : {
            icon: 'lifebuoy',
            title: `${milestone.count} cravings beaten`,
            body: 'Every one you rode out made you stronger.',
          };
    case 'first_on_plan':
      return {
        icon: 'calendar-check',
        title: 'Your first day on plan',
        body: 'You stayed within your target for a whole day.',
      };
    case 'plan_week':
      return {
        icon: 'trophy',
        title: `Week ${milestone.week} complete`,
        body: 'Seven days in a row within your target.',
      };
    case 'comeback':
      return {
        icon: 'sprout',
        title: 'Welcome back',
        body: `${plantName} missed you. Today counts.`,
      };
  }
}

function StageCelebration({
  stageId,
  away,
  plantName,
  confetti,
  onContinue,
}: {
  stageId: number;
  away: boolean;
  plantName: string;
  confetti: boolean;
  onContinue: () => void;
}) {
  const theme = useTheme<AppTheme>();
  const insets = useSafeAreaInsets();
  const { reduceMotion } = useAppMotion();
  const stage = PLANT_STAGES[stageId];
  const [grown, setGrown] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setTimeout(() => setGrown(true), GROW_DELAY);
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <LinearGradient
      colors={[theme.appColors.plantTop, theme.colors.background]}
      style={styles.full}
    >
      <ScrollView
        contentContainerStyle={[
          styles.fullContent,
          { paddingBottom: insets.bottom + 24, paddingTop: insets.top + 24 },
        ]}
      >
        <Text
          variant='labelLarge'
          style={[styles.eyebrow, { color: theme.colors.primary }]}
        >
          {away ? 'While you were away…' : 'Milestone'}
        </Text>
        <ProgressRing
          accessibilityLabel={`${stage.minGoodDays} good days`}
          progress={1}
          size={132}
          strokeWidth={9}
        >
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.badgeNumber, { color: theme.colors.onPrimaryContainer }]}
          >
            <AnimatedNumber from={0} value={stage.minGoodDays} />
          </Text>
          <Text variant='labelMedium' style={{ color: theme.colors.onSurfaceVariant }}>
            {stage.minGoodDays === 1 ? 'good day' : 'good days'}
          </Text>
        </ProgressRing>
        <Text accessibilityRole='header' variant='headlineMedium' style={styles.centered}>
          {stage.message}
        </Text>
        <PlantView stage={grown ? stageId : stageId - 1} size={220} sway />
        <Text variant='titleMedium' style={[styles.centered, { color: theme.colors.primary }]}>
          {grown
            ? `${plantName} is now ${stage.phrase}`
            : `${plantName} is growing…`}
        </Text>
        <Button
          contentStyle={styles.button}
          mode='contained'
          onPress={onContinue}
          style={styles.continue}
        >
          Continue
        </Button>
      </ScrollView>
      {confetti && grown ? <Confetti count={60} /> : null}
    </LinearGradient>
  );
}

/**
 * Shows at most one celebration at a time, on Home only. `blocked` is true while Home is
 * unfocused or showing something else.
 */
export function CelebrationHost({
  plant,
  currencyCode,
  blocked,
  onVisibleChange,
}: {
  plant: PlantSnapshot | null;
  currencyCode: CurrencyCode;
  blocked: boolean;
  onVisibleChange: (visible: boolean) => void;
}) {
  const theme = useTheme<AppTheme>();
  const { reduceMotion } = useAppMotion();
  const [active, setActive] = useState<Active | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Ids handled here whose saved state may not have been reloaded yet.
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!plant || blocked || active) return;
    const pending = plant.pendingMilestones.filter((row) => !handled.current.has(row.id));
    if (pending.length === 0) return;
    const { next, retire } = planCelebrations({
      pending,
      currency: currencyCode,
      thirsty: plant.model.state === 'thirsty',
      enabled: plant.celebrationsEnabled,
      ...getCelebrationSession(),
    });
    // Recorded as soon as it is shown, so it can never appear twice.
    const done = next ? [...retire, next.id] : retire;
    done.forEach((id) => handled.current.add(id));
    if (done.length > 0) void celebrate(done);
    if (!next) return;
    recordCelebrationShown(next.milestone.tier);
    haptics.success();
    onVisibleChange(true);
    setActive({ ...next, away: Date.now() - next.reachedAt > DAY_MS });
    setSheetOpen(true);
  }, [active, blocked, currencyCode, onVisibleChange, plant]);

  const close = () => {
    setSheetOpen(false);
    setActive(null);
    onVisibleChange(false);
    if (active?.milestone.kind === 'stage') {
      void maybeRequestReview(active.milestone.stageId);
    }
  };

  if (!active || !plant) return null;
  const plantName = plant.name ?? 'Your plant';
  const confetti = plant.confettiEnabled && !reduceMotion;

  if (active.milestone.kind === 'stage') {
    return (
      <Modal
        animationType={reduceMotion ? 'none' : 'fade'}
        navigationBarTranslucent
        onRequestClose={close}
        statusBarTranslucent
        visible
      >
        <StageCelebration
          away={active.away}
          confetti={confetti}
          onContinue={close}
          plantName={plantName}
          stageId={active.milestone.stageId}
        />
      </Modal>
    );
  }

  const copy = mediumCopy(active.milestone, plantName, currencyCode);
  return (
    <BottomSheet onDismiss={close} visible={sheetOpen}>
      <View style={styles.sheet}>
        {active.away ? (
          <Text variant='labelLarge' style={{ color: theme.colors.primary }}>
            While you were away…
          </Text>
        ) : null}
        <View style={[styles.icon, { backgroundColor: theme.colors.primaryContainer }]}>
          <AppSymbol name={copy.icon} size={34} color={theme.colors.primary} />
        </View>
        <Text accessibilityRole='header' variant='headlineSmall' style={styles.centered}>
          {copy.title}
        </Text>
        <Text
          variant='bodyLarge'
          style={[styles.centered, { color: theme.colors.onSurfaceVariant }]}
        >
          {copy.body}
        </Text>
        <Button
          contentStyle={styles.button}
          mode='contained'
          onPress={close}
          style={styles.continue}
        >
          Continue
        </Button>
      </View>
      {confetti ? <Confetti count={26} top='20%' /> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  fullContent: {
    alignItems: 'center',
    flexGrow: 1,
    gap: 14,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  eyebrow: { fontWeight: '700' },
  badgeNumber: { fontFamily: headingFont.extraBold, fontSize: 44, lineHeight: 52 },
  centered: { textAlign: 'center' },
  button: { minHeight: 54 },
  continue: { alignSelf: 'stretch', borderRadius: 28, marginTop: 12 },
  sheet: { alignItems: 'center', gap: 12, paddingTop: 8 },
  icon: {
    alignItems: 'center',
    borderRadius: 34,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
});
