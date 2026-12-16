import { AppSymbol, type AppSymbolName } from '@/components/AppSymbol';
import { PlantView } from '@/components/PlantView';
import { useAppMotion } from '@/hooks/useAppMotion';
import { headingFont, type AppTheme } from '@/theme';
import {
  detectCurrencyFromDevice,
  formatMoney,
  type CurrencyCode,
} from '@/utils/currency';
import { PLANT_STAGES, SHOWCASE_PLANT_STAGE } from '@/utils/plant';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Every illustration is drawn on this square, then scaled to fit the screen. */
const CANVAS = 300;
const MINT = '#9FE3B8';
const DEEP_GREEN = '#173F33';
const SOFT_SHADOW = '0 10px 24px rgba(13, 46, 33, 0.14)';

// An example for the savings slide, close to a week of skipped cigarettes.
const SAMPLE_SAVINGS: Record<CurrencyCode, number> = {
  INR: 840,
  USD: 25,
  CAD: 30,
  GBP: 25,
};

// The label beside the tree has to match the stage it shows.
const GREAT_TREE_DAYS = PLANT_STAGES[SHOWCASE_PLANT_STAGE].minGoodDays;

/** Cards sit on the pale circle, so in dark mode they need a lighter green than usual. */
const cardColor = (theme: AppTheme) =>
  theme.dark ? '#31483D' : theme.colors.surface;

type ArtProps = { active: boolean };
type Origin = [x: number, y: number];

/** Pops content in the first time its slide becomes active. It then stays visible. */
function Pop({
  active,
  children,
  delay = 0,
  origin,
  style,
}: {
  active: boolean;
  children: ReactNode;
  delay?: number;
  origin?: Origin;
  style?: StyleProp<ViewStyle>;
}) {
  const { reduceMotion } = useAppMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) progress.value = 1;
    else if (active) {
      progress.value = withDelay(
        delay,
        withTiming(1, { duration: 550, easing: Easing.out(Easing.back(1.6)) }),
      );
    }
  }, [active, delay, progress, reduceMotion]);
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 1.5),
    transform: [{ scale: 0.3 + progress.value * 0.7 }],
  }));
  return (
    <Animated.View
      style={[style, origin ? { transformOrigin: [...origin, 0] } : null, animated]}
    >
      {children}
    </Animated.View>
  );
}

/** A value that goes 0 → 1 → 0 for as long as the slide is active. */
function useLoop(active: boolean, duration: number, delay = 0, rest = 0) {
  const { reduceMotion } = useAppMotion();
  const value = useSharedValue(rest);
  useEffect(() => {
    if (!active || reduceMotion) {
      value.value = withTiming(rest, { duration: 200 });
      return;
    }
    const half = { duration: duration / 2, easing: Easing.inOut(Easing.sin) };
    value.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, half), withTiming(0, half)), -1),
    );
    return () => cancelAnimation(value);
  }, [active, delay, duration, reduceMotion, rest, value]);
  return value;
}

function Floating({
  active,
  children,
  delay = 0,
  style,
}: {
  active: boolean;
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const lift = useLoop(active, 4000, delay);
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.value * -8 }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

function Halo() {
  const theme = useTheme<AppTheme>();
  return (
    <View
      style={[
        styles.halo,
        {
          backgroundColor: theme.dark
            ? 'rgba(255, 255, 255, 0.05)'
            : 'rgba(255, 255, 255, 0.6)',
        },
      ]}
    />
  );
}

/** Text inside the drawings. It scales with the drawing, not with the system font size. */
function ArtText({
  bold = false,
  color,
  children,
  size,
}: {
  bold?: boolean;
  color: string;
  children: ReactNode;
  size: number;
}) {
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      style={[
        { color, fontSize: size, lineHeight: size * 1.3 },
        bold ? styles.artBold : styles.artText,
      ]}
    >
      {children}
    </Text>
  );
}

function Leaf({ angle, color, x, y }: {
  angle: number;
  color: string;
  x: number;
  y: number;
}) {
  return (
    <Path
      d='M0 0 C10 -12 24 -9 30 0 C24 9 10 12 0 0Z'
      fill={color}
      transform={`translate(${x} ${y}) rotate(${angle})`}
    />
  );
}

/** The same tree as the paywall. It grows up from the ground the first time it is seen. */
function Tree({ active, left, size, top }: {
  active: boolean;
  left: number;
  size: number;
  top: number;
}) {
  return (
    <Pop
      active={active}
      delay={150}
      origin={[size / 2, size * 0.9]}
      style={[styles.absolute, { left, top }]}
    >
      <PlantView size={size} stage={SHOWCASE_PLANT_STAGE} sway={active} />
    </Pop>
  );
}

export function WelcomeArt({ active }: ArtProps) {
  return (
    <>
      <Halo />
      <Floating active={active} style={[styles.absolute, { left: 30, top: 40 }]}>
        <Svg height={40} width={40}>
          <Leaf angle={-40} color={MINT} x={6} y={30} />
        </Svg>
      </Floating>
      <Floating
        active={active}
        delay={1200}
        style={[styles.absolute, { right: 26, top: 80 }]}
      >
        <Svg height={34} viewBox='0 0 40 40' width={34}>
          <Leaf angle={-140} color='#7CC491' x={34} y={30} />
        </Svg>
      </Floating>
      <Tree active={active} left={35} size={230} top={30} />
    </>
  );
}

export function LogArt({ active }: ArtProps) {
  const theme = useTheme<AppTheme>();
  const { reduceMotion } = useAppMotion();
  const cycle = useSharedValue(0);
  useEffect(() => {
    if (!active || reduceMotion) {
      cycle.value = 0;
      return;
    }
    cycle.value = withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.linear }),
      -1,
    );
    return () => cancelAnimation(cycle);
  }, [active, cycle, reduceMotion]);
  const press = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(cycle.value, [0, 0.62, 0.7, 0.85, 1], [1, 1, 0.94, 1, 1]) },
    ],
  }));
  const ripple = useAnimatedStyle(() => ({
    opacity: interpolate(cycle.value, [0, 0.62, 0.7, 1], [0, 0, 0.5, 0]),
    transform: [{ scale: interpolate(cycle.value, [0, 0.62, 1], [0.4, 0.4, 1.7]) }],
  }));
  return (
    <>
      <Halo />
      <View
        style={[
          styles.logCard,
          { backgroundColor: cardColor(theme) },
        ]}
      >
        <View style={styles.logTop}>
          <Svg height={64} width={64}>
            <Circle
              cx={32}
              cy={32}
              fill='none'
              r={26}
              stroke={theme.dark ? theme.colors.outline : theme.colors.surfaceVariant}
              strokeOpacity={theme.dark ? 0.35 : 1}
              strokeWidth={8}
            />
            <Path
              d='M32 6 A26 26 0 0 1 32 58'
              fill='none'
              stroke={theme.colors.primary}
              strokeLinecap='round'
              strokeWidth={8}
            />
          </Svg>
          <View>
            <ArtText color={theme.colors.onSurfaceVariant} size={13}>
              Today
            </ArtText>
            <View style={styles.logCount}>
              <ArtText bold color={theme.colors.onSurface} size={26}>
                1
              </ArtText>
              <ArtText color={theme.colors.onSurfaceVariant} size={15}>
                of 2
              </ArtText>
            </View>
          </View>
        </View>
        <Animated.View
          style={[styles.logButton, { borderColor: theme.colors.outline }, press]}
        >
          <AppSymbol color={theme.colors.primary} name='plus' size={19} />
          <ArtText color={theme.colors.primary} size={15}>
            I smoked
          </ArtText>
          <Animated.View
            style={[styles.ripple, { backgroundColor: theme.colors.primary }, ripple]}
          />
        </Animated.View>
      </View>
      <Pop
        active={active}
        delay={700}
        style={[styles.logged, { backgroundColor: theme.colors.primary }]}
      >
        <ArtText color={theme.colors.onPrimary} size={13}>
          Logged · 4:12 PM
        </ArtText>
      </Pop>
    </>
  );
}

function Chip({
  icon,
  label,
  solid = false,
}: {
  icon: AppSymbolName;
  label: string;
  solid?: boolean;
}) {
  const theme = useTheme<AppTheme>();
  return (
    <View
      style={[styles.chip, { backgroundColor: cardColor(theme) }]}
    >
      <View
        style={[
          styles.chipIcon,
          {
            backgroundColor: solid
              ? theme.colors.primary
              : theme.colors.primaryContainer,
          },
        ]}
      >
        <AppSymbol
          color={solid ? theme.colors.onPrimary : theme.colors.primary}
          name={icon}
          size={17}
        />
      </View>
      <ArtText color={theme.colors.onSurface} size={14}>
        {label}
      </ArtText>
    </View>
  );
}

// The names match the triggers people pick from when they log.
const TRIGGERS: {
  icon: AppSymbolName;
  label: string;
  left: number;
  top: number;
  float: number;
}[] = [
  { icon: 'lightning-bolt', label: 'Stress', left: 24, top: 42, float: 0 },
  { icon: 'coffee', label: 'Coffee', left: 170, top: 62, float: 800 },
  { icon: 'silverware-fork-knife', label: 'After meals', left: 4, top: 188, float: 1600 },
  { icon: 'clock-outline', label: 'Boredom', left: 164, top: 200, float: 400 },
  { icon: 'account-group-outline', label: 'Social', left: 92, top: 252, float: 1200 },
];

export function TriggersArt({ active }: ArtProps) {
  return (
    <>
      <Halo />
      <View style={styles.question}>
        <Pop active={active} style={styles.questionPill}>
          <ArtText bold color={MINT} size={14}>
            What’s your trigger?
          </ArtText>
        </Pop>
      </View>
      {TRIGGERS.map(({ icon, label, left, top, float }, index) => (
        <Pop
          active={active}
          delay={250 + index * 130}
          key={label}
          style={[styles.absolute, { left, top }]}
        >
          <Floating active={active} delay={float}>
            <Chip icon={icon} label={label} />
          </Floating>
        </Pop>
      ))}
    </>
  );
}

function BreathRing({
  active,
  children,
  delay,
  style,
}: {
  active: boolean;
  children?: ReactNode;
  delay: number;
  style: StyleProp<ViewStyle>;
}) {
  const breath = useLoop(active, 8000, delay, 0.8);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 0.78 + breath.value * 0.28 }],
  }));
  return <Animated.View style={[styles.ring, style, animated]}>{children}</Animated.View>;
}

export function BreatheArt({ active }: ArtProps) {
  const theme = useTheme<AppTheme>();
  const tint = theme.dark ? '111, 211, 166' : '43, 138, 104';
  return (
    <>
      <BreathRing
        active={active}
        delay={0}
        style={{ backgroundColor: `rgba(${tint}, 0.10)`, inset: 0 }}
      />
      <BreathRing
        active={active}
        delay={250}
        style={{ backgroundColor: `rgba(${tint}, 0.16)`, inset: 38 }}
      />
      <BreathRing active={active} delay={500} style={styles.breathCore}>
        <ArtText bold color={DEEP_GREEN} size={20}>
          Breathe in
        </ArtText>
        <ArtText color='#215C4A' size={15}>
          2:58
        </ArtText>
      </BreathRing>
    </>
  );
}

export function GrowArt({ active }: ArtProps) {
  const theme = useTheme<AppTheme>();
  const currency = detectCurrencyFromDevice();
  return (
    <>
      <Halo />
      <Tree active={active} left={0} size={230} top={50} />
      <Pop
        active={active}
        delay={1150}
        style={[styles.days, { backgroundColor: cardColor(theme) }]}
      >
        <AppSymbol color='#E86B1F' filled name='fire' size={17} />
        <ArtText color={theme.colors.onSurface} size={13}>
          {GREAT_TREE_DAYS} good days
        </ArtText>
      </Pop>
      <Pop
        active={active}
        delay={800}
        style={[styles.savings, { backgroundColor: cardColor(theme) }]}
      >
        <ArtText color={theme.colors.onSurfaceVariant} size={12}>
          Saved this week
        </ArtText>
        <ArtText bold color={theme.colors.primary} size={28}>
          {formatMoney(SAMPLE_SAVINGS[currency], currency, { compact: true })}
        </ArtText>
      </Pop>
    </>
  );
}

const PROMISES = [
  { label: 'No account', left: -6, top: 206 },
  { label: 'No sign-up', left: 158, top: 206 },
  { label: 'Stays on your phone', left: 54, top: 254 },
];

export function PrivateArt({ active }: ArtProps) {
  const theme = useTheme<AppTheme>();
  return (
    <>
      <Halo />
      <Pop active={active} style={styles.lock}>
        <LinearGradient
          colors={[theme.appColors.heroEnd, theme.appColors.heroStart]}
          end={{ x: 0.7, y: 1 }}
          start={{ x: 0.3, y: 0 }}
          style={styles.lockFill}
        >
          <Svg fill='none' height={72} viewBox='0 0 24 24' width={72}>
            <Rect
              height={11}
              rx={2}
              stroke={MINT}
              strokeWidth={1.8}
              width={18}
              x={3}
              y={11}
            />
            <Path
              d='M7 11V7a5 5 0 0 1 10 0v4'
              stroke={MINT}
              strokeLinecap='round'
              strokeWidth={1.8}
            />
          </Svg>
        </LinearGradient>
      </Pop>
      {PROMISES.map(({ label, left, top }, index) => (
        <Pop
          active={active}
          delay={400 + index * 180}
          key={label}
          style={[styles.absolute, { left, top }]}
        >
          <Chip icon='check' label={label} solid />
        </Pop>
      ))}
    </>
  );
}

/** Decoration only: the slide's title and text say the same, so screen readers skip it. */
export function ArtFrame({ children, size }: { children: ReactNode; size: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      pointerEvents='none'
      style={{ height: size, width: size }}
    >
      <View style={[styles.canvas, { transform: [{ scale: size / CANVAS }] }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  canvas: { height: CANVAS, transformOrigin: [0, 0, 0], width: CANVAS },
  artText: { fontFamily: 'Roboto_500Medium' },
  artBold: { fontFamily: headingFont.extraBold },
  halo: { borderRadius: 140, inset: 10, position: 'absolute' },
  logCard: {
    borderRadius: 24,
    boxShadow: '0 18px 40px rgba(13, 46, 33, 0.14)',
    left: 22,
    padding: 20,
    position: 'absolute',
    top: 70,
    width: 256,
  },
  logTop: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  logCount: { alignItems: 'baseline', flexDirection: 'row', gap: 6 },
  logButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 8,
    height: 48,
    justifyContent: 'center',
    marginTop: 18,
  },
  ripple: {
    borderRadius: 20,
    height: 40,
    left: 150,
    position: 'absolute',
    top: 3,
    width: 40,
  },
  logged: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'absolute',
    right: 0,
    top: 30,
  },
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    boxShadow: SOFT_SHADOW,
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 7,
    paddingRight: 14,
    paddingVertical: 6,
  },
  chipIcon: {
    alignItems: 'center',
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  question: { alignItems: 'center', left: 0, position: 'absolute', right: 0, top: 124 },
  questionPill: {
    backgroundColor: DEEP_GREEN,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  ring: { borderRadius: 999, position: 'absolute' },
  breathCore: {
    alignItems: 'center',
    backgroundColor: MINT,
    boxShadow: '0 20px 40px rgba(13, 46, 33, 0.18)',
    gap: 4,
    inset: 76,
    justifyContent: 'center',
  },
  days: {
    alignItems: 'center',
    borderRadius: 999,
    boxShadow: SOFT_SHADOW,
    flexDirection: 'row',
    gap: 6,
    left: 4,
    paddingLeft: 9,
    paddingRight: 13,
    paddingVertical: 7,
    position: 'absolute',
    top: 16,
  },
  savings: {
    borderRadius: 20,
    boxShadow: '0 16px 34px rgba(13, 46, 33, 0.16)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    position: 'absolute',
    right: -14,
    top: 212,
    width: 146,
  },
  lock: {
    borderRadius: 80,
    boxShadow: '0 22px 44px rgba(13, 46, 33, 0.28)',
    height: 160,
    left: 70,
    position: 'absolute',
    top: 34,
    width: 160,
  },
  lockFill: {
    alignItems: 'center',
    borderRadius: 80,
    flex: 1,
    justifyContent: 'center',
  },
});
