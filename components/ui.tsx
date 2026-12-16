import { designTokens, type AppTheme } from '@/theme';
import { AppSymbol, type AppSymbolName } from '@/components/AppSymbol';
import { useAppMotion } from '@/hooks/useAppMotion';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle } from 'react-native-svg';
import {
  Button,
  Card,
  Surface,
  Text,
  useTheme,
} from 'react-native-paper';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Fades content in when it mounts, optionally sliding from the right. Use this instead of
 * Reanimated's `entering`: when a sheet or a navigation interrupts that, the content can
 * stay invisible for good.
 */
export function Appear({
  children,
  slide = 0,
}: {
  children: ReactNode;
  slide?: number;
}) {
  const { reduceMotion } = useAppMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = reduceMotion
      ? 1
      : withTiming(1, { duration: designTokens.motion.standard });
  }, [progress, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateX: (1 - progress.value) * slide }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function ScreenContainer({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAwareScrollView
      bottomOffset={designTokens.spacing.xl}
      keyboardShouldPersistTaps='handled'
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + designTokens.spacing.md },
        style,
      ]}
    >
      <Appear>{children}</Appear>
    </KeyboardAwareScrollView>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text variant='headlineMedium' style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant='bodyMedium'
            style={{ color: theme.colors.onSurfaceVariant }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function PremiumCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <Card
      mode='contained'
      style={[
        styles.card,
        {
          backgroundColor:
            theme.colors.elevation?.level1 ?? theme.colors.surface,
        },
        style,
      ]}
    >
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}

export function AnimatedPressable({
  children,
  style,
  ...props
}: Omit<PressableProps, 'style'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { reduceMotion } = useAppMotion();
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - pressed.value * 0.08,
    transform: [{ scale: reduceMotion ? 1 : 1 - pressed.value * 0.02 }],
  }));
  return (
    <Pressable
      {...props}
      onPressIn={(event) => {
        pressed.value = withTiming(1, { duration: designTokens.motion.fast });
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = withTiming(0, { duration: designTokens.motion.fast });
        props.onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

export type MetricCardProps = {
  label: string;
  value: number | string;
  unit?: string;
  icon: AppSymbolName;
  trend?: { direction: 'up' | 'down' | 'neutral'; label: string };
  tone?: 'default' | 'success' | 'warning' | 'premium';
  accessibilityLabel: string;
};

export function MetricCard({
  label,
  value,
  unit,
  icon,
  trend,
  tone = 'default',
  accessibilityLabel,
}: MetricCardProps) {
  const theme = useTheme<AppTheme>();
  const color =
    tone === 'success'
      ? theme.appColors.success
      : tone === 'warning'
        ? theme.appColors.warning
        : tone === 'premium'
          ? theme.appColors.premium
          : theme.colors.primary;
  return (
    <PremiumCard style={styles.metric} >
      <View accessible accessibilityLabel={accessibilityLabel}>
        <View style={styles.metricTop}>
          <Text
            variant='labelLarge'
            style={{ color: theme.colors.onSurfaceVariant, flexShrink: 1 }}
          >
            {label}
          </Text>
          <AppSymbol name={icon} size={20} color={color} />
        </View>
        <View style={styles.metricValue}>
          <Text variant='headlineMedium' style={{ color, fontWeight: '700' }}>
            {value}
          </Text>
          {unit ? <Text variant='bodyMedium'>{unit}</Text> : null}
        </View>
        {trend ? (
          <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
            {trend.label}
          </Text>
        ) : null}
      </View>
    </PremiumCard>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text variant='titleMedium'>{title}</Text>
        {subtitle ? (
          <Text variant='bodySmall' style={{ color: theme.colors.onSurfaceVariant }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'premium';
}) {
  const theme = useTheme<AppTheme>();
  const palette =
    tone === 'success'
      ? [theme.appColors.successContainer, theme.appColors.success]
      : tone === 'warning'
        ? [theme.appColors.warningContainer, theme.appColors.warning]
        : tone === 'premium'
          ? [theme.appColors.premiumContainer, theme.appColors.premium]
          : [theme.colors.surfaceVariant, theme.colors.onSurfaceVariant];
  return (
    <Surface style={[styles.pill, { backgroundColor: palette[0] }]} elevation={0}>
      <Text variant='labelMedium' style={{ color: palette[1], fontWeight: '700' }}>
        {label}
      </Text>
    </Surface>
  );
}

export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 10,
  children,
  accessibilityLabel,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill='none'
          stroke={theme.colors.surfaceVariant}
          strokeWidth={strokeWidth}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill='none'
          stroke={theme.colors.primary}
          strokeWidth={strokeWidth}
          strokeLinecap='round'
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - clamped)}
          rotation='-90'
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.ringContent}>{children}</View>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon: AppSymbolName;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.state}>
      <Surface style={[styles.stateIcon, { backgroundColor: theme.colors.primaryContainer }]} elevation={0}>
        <AppSymbol name={icon} size={28} color={theme.colors.primary} />
      </Surface>
      <Text variant='titleMedium' style={{ fontWeight: '700' }}>{title}</Text>
      <Text style={[styles.stateMessage, { color: theme.colors.onSurfaceVariant }]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button mode='outlined' onPress={onAction}>{actionLabel}</Button>
      ) : null}
    </View>
  );
}

export function SkeletonCard() {
  const theme = useTheme();
  return (
    <View style={[styles.skeleton, { backgroundColor: theme.colors.surfaceVariant }]}>
      <View style={[styles.skeletonLine, { backgroundColor: theme.colors.outlineVariant }]} />
      <View style={[styles.skeletonLineShort, { backgroundColor: theme.colors.outlineVariant }]} />
    </View>
  );
}

export type ScreenState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'empty' }
  | { status: 'error'; message: string; retry: () => void };

export function AnimatedNumber({ value, from = value }: { value: number; from?: number }) {
  const [display, setDisplay] = useState(from);
  const displayRef = useRef(from);
  const { reduceMotion } = useAppMotion();
  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      displayRef.current = value;
      return;
    }
    const start = displayRef.current;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - startedAt) / designTokens.motion.standard);
      const next = Math.round(start + (value - start) * progress);
      displayRef.current = next;
      setDisplay(next);
      if (progress === 1) {
        clearInterval(timer);
      }
    }, 16);
    return () => clearInterval(timer);
  }, [reduceMotion, value]);
  return <>{display}</>;
}

export function StatTile({
  icon,
  label,
  value,
  accessibilityLabel,
}: {
  icon: AppSymbolName;
  label: string;
  value: ReactNode;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={[styles.tile, { backgroundColor: theme.colors.elevation.level1 }]}
    >
      <AppSymbol name={icon} size={20} color={theme.colors.primary} />
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        variant='titleLarge'
        style={styles.tileValue}
      >
        {value}
      </Text>
      <Text
        // Three tiles share a row: larger text would split words.
        maxFontSizeMultiplier={1.25}
        variant='bodySmall'
        style={{ color: theme.colors.onSurfaceVariant }}
      >
        {label}
      </Text>
    </View>
  );
}

export function ProgressBar({
  progress,
  accessibilityLabel,
}: {
  progress: number;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const { reduceMotion } = useAppMotion();
  const clamped = Math.max(0, Math.min(1, progress));
  const width = useSharedValue(reduceMotion ? clamped : 0);
  useEffect(() => {
    width.value = withTiming(clamped, { duration: reduceMotion ? 0 : 700 });
  }, [clamped, reduceMotion, width]);
  const fill = useAnimatedStyle(() => ({
    width: `${Math.max(3, width.value * 100)}%`,
  }));
  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole='progressbar'
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.bar, { backgroundColor: theme.colors.primaryContainer }]}
    >
      <Animated.View
        style={[styles.barFill, { backgroundColor: theme.colors.primary }, fill]}
      />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  const { reduceMotion } = useAppMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const position = useSharedValue(0);
  const itemWidth = width / options.length;
  useEffect(() => {
    const target = index * itemWidth;
    position.value = reduceMotion
      ? withTiming(target, { duration: 0 })
      : withSpring(target, designTokens.motion.spring);
  }, [index, itemWidth, position, reduceMotion]);
  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value }],
  }));
  return (
    <View
      accessibilityRole='tablist'
      style={[styles.segmented, { backgroundColor: theme.colors.surfaceVariant }]}
    >
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={styles.segmentedTrack}
      >
        {width > 0 ? (
          <Animated.View
            style={[
              styles.segmentedThumb,
              { backgroundColor: theme.colors.primary, width: itemWidth },
              indicator,
            ]}
          />
        ) : null}
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              accessibilityRole='tab'
              accessibilityState={{ selected }}
              key={option.value}
              onPress={() => onChange(option.value)}
              style={styles.segmentedItem}
            >
              <Text
                variant='labelLarge'
                style={{
                  color: selected
                    ? theme.colors.onPrimary
                    : theme.colors.onSurfaceVariant,
                  fontWeight: selected ? '700' : '500',
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function BottomSheet({
  visible,
  onDismiss,
  children,
}: {
  visible: boolean;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { reduceMotion } = useAppMotion();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    const duration = reduceMotion ? 0 : designTokens.motion.standard;
    if (visible) {
      progress.value = withTiming(1, { duration });
    } else {
      progress.value = withTiming(0, { duration }, (finished) => {
        if (finished) scheduleOnRN(setMounted, false);
      });
    }
  }, [progress, reduceMotion, visible]);

  const backdrop = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height * 0.6 }],
  }));

  if (!mounted) return null;

  return (
    <Modal
      animationType='none'
      navigationBarTranslucent
      onRequestClose={onDismiss}
      statusBarTranslucent
      transparent
      visible
    >
      <KeyboardAvoidingView behavior='padding' style={styles.sheetRoot}>
        <Animated.View style={[styles.sheetBackdrop, backdrop]}>
          <Pressable
            accessibilityLabel='Close'
            accessibilityRole='button'
            onPress={onDismiss}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.elevation.level2,
              flexShrink: 1,
              maxHeight: height * 0.88,
            },
            sheet,
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: theme.colors.outlineVariant }]} />
          <ScrollView
            bounces={false}
            contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}
            keyboardShouldPersistTaps='handled'
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 20, flex: 1, gap: 2, minWidth: 0, padding: 12 },
  tileValue: { fontVariant: ['tabular-nums'] },
  bar: { borderRadius: 4, height: 8, overflow: 'hidden', width: '100%' },
  barFill: { borderRadius: 4, height: '100%' },
  segmented: { borderRadius: 22, padding: 4 },
  segmentedTrack: { flexDirection: 'row' },
  segmentedThumb: { borderRadius: 18, bottom: 0, left: 0, position: 'absolute', top: 0 },
  segmentedItem: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 44 },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 20, 15, 0.46)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { alignSelf: 'center', borderRadius: 2, height: 4, marginBottom: 16, width: 36 },
  screen: { paddingHorizontal: 16, paddingBottom: 132 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  headerText: { flex: 1, gap: 2 },
  title: { fontWeight: '700', letterSpacing: -0.4 },
  card: { borderRadius: designTokens.radius.lg },
  metric: { flex: 1, minWidth: 140 },
  metricTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricValue: { flexDirection: 'row', gap: 4, alignItems: 'baseline', marginTop: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24, marginBottom: 10 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: designTokens.radius.pill },
  ringContent: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  state: { alignItems: 'center', padding: 28, gap: 10 },
  stateIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  stateMessage: { textAlign: 'center', lineHeight: 21, marginBottom: 6 },
  skeleton: { height: 120, borderRadius: designTokens.radius.lg, padding: 20, gap: 12 },
  skeletonLine: { height: 16, width: '70%', borderRadius: 8 },
  skeletonLineShort: { height: 12, width: '42%', borderRadius: 8 },
});
