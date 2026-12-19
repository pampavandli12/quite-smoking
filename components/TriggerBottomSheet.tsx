import { useEffect, useState } from 'react';
import {
  AppSymbol,
  appSymbolSource,
  type AppSymbolName,
} from '@/components/AppSymbol';
import {
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  IconButton,
  Surface,
  Text,
  TouchableRipple,
  useTheme,
} from 'react-native-paper';

type TriggerOption = {
  icon: AppSymbolName;
  label: string;
  value: string;
};

type TriggerBottomSheetProps = {
  loading?: boolean;
  onDismiss: () => void;
  /** Pick a past date and time for the log, keeping the chosen trigger. */
  onPickDateTime: (trigger?: string) => void;
  /** Log right now with the chosen trigger (undefined when skipped). */
  onSelect: (trigger?: string) => void;
  visible: boolean;
};

type SheetStep = 'trigger' | 'when';

const ANIMATION_DURATION = 220;

const triggerOptions: TriggerOption[] = [
  {
    label: 'Stress',
    value: 'stress',
    icon: 'lightning-bolt',
  },
  {
    label: 'Coffee',
    value: 'coffee',
    icon: 'coffee',
  },
  {
    label: 'Boredom',
    value: 'boredom',
    icon: 'clock-outline',
  },
  {
    label: 'After Meals',
    value: 'after meals',
    icon: 'silverware-fork-knife',
  },
  {
    label: 'Social',
    value: 'social situations',
    icon: 'account-group-outline',
  },
  {
    label: 'Anxiety',
    value: 'anxiety',
    icon: 'alert-circle-outline',
  },
  {
    label: 'Alcohol',
    value: 'alcohol',
    icon: 'water-outline',
  },
  {
    label: 'Habit',
    value: 'habit',
    icon: 'repeat',
  },
];

function TriggerButton({
  disabled,
  option,
  onPress,
}: {
  disabled?: boolean;
  option: TriggerOption;
  onPress: () => void;
}) {
  const theme = useTheme();
  const rippleColor = theme.colors.primary.replace(/[\d.]+\)$/, '0.12)');
  const surfaceColor = theme.colors.elevation?.level1 ?? theme.colors.surface;
  const iconBackground = theme.dark
    ? theme.colors.secondaryContainer
    : theme.colors.primaryContainer;

  return (
    <Surface
      elevation={1}
      mode='flat'
      style={[
        styles.triggerSurface,
        {
          backgroundColor: surfaceColor,
          borderColor: theme.colors.outlineVariant,
          opacity: disabled ? 0.54 : 1,
        },
      ]}
    >
      <TouchableRipple
        accessibilityRole='button'
        borderless
        disabled={disabled}
        onPress={onPress}
        rippleColor={rippleColor}
        style={styles.triggerButton}
      >
        <View style={styles.triggerContent}>
          <View style={[styles.iconBox, { backgroundColor: iconBackground }]}>
            <AppSymbol
              name={option.icon}
              size={22}
              color={
                theme.dark
                  ? theme.colors.onSecondaryContainer
                  : theme.colors.onPrimaryContainer
              }
            />
          </View>
          <Text
            variant='titleSmall'
            style={[styles.triggerLabel, { color: theme.colors.onSurface }]}
          >
            {option.label}
          </Text>
        </View>
      </TouchableRipple>
    </Surface>
  );
}

function WhenButton({
  description,
  disabled,
  icon,
  label,
  onPress,
}: {
  description: string;
  disabled?: boolean;
  icon: AppSymbolName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const rippleColor = theme.colors.primary.replace(/[\d.]+\)$/, '0.12)');
  const surfaceColor = theme.colors.elevation?.level1 ?? theme.colors.surface;
  const iconBackground = theme.dark
    ? theme.colors.secondaryContainer
    : theme.colors.primaryContainer;

  return (
    <Surface
      elevation={1}
      mode='flat'
      style={[
        styles.whenSurface,
        {
          backgroundColor: surfaceColor,
          borderColor: theme.colors.outlineVariant,
          opacity: disabled ? 0.54 : 1,
        },
      ]}
    >
      <TouchableRipple
        accessibilityRole='button'
        accessibilityLabel={label}
        borderless
        disabled={disabled}
        onPress={onPress}
        rippleColor={rippleColor}
        style={styles.whenButton}
      >
        <View style={styles.whenContent}>
          <View style={[styles.iconBox, { backgroundColor: iconBackground }]}>
            <AppSymbol
              name={icon}
              size={22}
              color={
                theme.dark
                  ? theme.colors.onSecondaryContainer
                  : theme.colors.onPrimaryContainer
              }
            />
          </View>
          <View style={styles.whenCopy}>
            <Text
              variant='titleSmall'
              style={[styles.whenLabel, { color: theme.colors.onSurface }]}
            >
              {label}
            </Text>
            <Text
              variant='bodySmall'
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {description}
            </Text>
          </View>
        </View>
      </TouchableRipple>
    </Surface>
  );
}

export default function TriggerBottomSheet({
  loading = false,
  onDismiss,
  onPickDateTime,
  onSelect,
  visible,
}: TriggerBottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [isMounted, setIsMounted] = useState(visible);
  const [step, setStep] = useState<SheetStep>('trigger');
  const [pendingTrigger, setPendingTrigger] = useState<string>();
  const progress = useSharedValue(0);
  const rippleColor = theme.colors.primary.replace(/[\d.]+\)$/, '0.12)');
  const sheetColor = theme.colors.elevation?.level2 ?? theme.colors.surface;

  useEffect(() => {
    // Start each opening at the trigger step. Reset once the close animation
    // finishes so the sheet doesn't jump between steps while sliding away.
    const finishClose = () => {
      setIsMounted(false);
      setStep('trigger');
      setPendingTrigger(undefined);
    };

    if (visible) {
      setIsMounted(true);
      progress.value = withTiming(1, { duration: ANIMATION_DURATION });
      return;
    }

    progress.value = withTiming(
      0,
      { duration: ANIMATION_DURATION },
      (finished) => {
        if (finished) {
          runOnJS(finishClose)();
        }
      },
    );
  }, [progress, visible]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: (1 - progress.value) * Math.min(height * 0.48, 420),
      },
    ],
  }));

  if (!isMounted) {
    return null;
  }

  const chooseTrigger = (trigger?: string) => {
    setPendingTrigger(trigger);
    setStep('when');
  };

  return (
    <Modal
      animationType='none'
      onRequestClose={onDismiss}
      transparent
      visible={isMounted}
    >
      <View style={styles.modalRoot}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            accessibilityRole='button'
            style={StyleSheet.absoluteFill}
            onPress={onDismiss}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetColor,
              borderColor: theme.colors.outlineVariant,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            },
            sheetStyle,
          ]}
        >
          <View style={styles.handle} />
          {step === 'when' ? (
            <>
              <View style={styles.whenHeader}>
                <IconButton
                  accessibilityLabel='Back to triggers'
                  disabled={loading}
                  icon={appSymbolSource('chevron-left')}
                  onPress={() => setStep('trigger')}
                  style={styles.backButton}
                />
                <Text variant='headlineSmall' style={styles.whenTitle}>
                  When did you smoke?
                </Text>
              </View>
              <Text
                variant='bodyMedium'
                style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
              >
                Forgot to log earlier? Pick the day and time it happened.
              </Text>
              <View style={styles.whenOptions}>
                <WhenButton
                  description='Log it with the current time'
                  disabled={loading}
                  icon='clock-outline'
                  label='Now'
                  onPress={() => onSelect(pendingTrigger)}
                />
                <WhenButton
                  description='Choose an earlier day and time'
                  disabled={loading}
                  icon='calendar-today'
                  label='Pick date & time'
                  onPress={() => onPickDateTime(pendingTrigger)}
                />
              </View>
            </>
          ) : (
            <>
              <Text variant='headlineSmall' style={styles.title}>
                What&apos;s your trigger?
              </Text>
              <Text
                variant='bodyMedium'
                style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
              >
                Understanding triggers helps you quit faster
              </Text>

              <View style={styles.grid}>
                {triggerOptions.map((option) => (
                  <TriggerButton
                    disabled={loading}
                    key={option.value}
                    option={option}
                    onPress={() => chooseTrigger(option.value)}
                  />
                ))}
              </View>

              <Surface
                elevation={0}
                mode='flat'
                style={[
                  styles.skipSurface,
                  {
                    backgroundColor: 'transparent',
                    borderColor: theme.colors.outlineVariant,
                    opacity: loading ? 0.54 : 1,
                  },
                ]}
              >
                <TouchableRipple
                  accessibilityRole='button'
                  borderless
                  disabled={loading}
                  onPress={() => chooseTrigger()}
                  rippleColor={rippleColor}
                  style={styles.skipButton}
                >
                  <View style={styles.skipContent}>
                    <Text
                      variant='labelLarge'
                      style={{ color: theme.colors.onSurfaceVariant }}
                    >
                      Skip - no specific trigger
                    </Text>
                  </View>
                </TouchableRipple>
              </Surface>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: 'rgba(139, 149, 167, 0.28)',
    borderRadius: 2,
    height: 4,
    marginBottom: 20,
    width: 40,
  },
  title: {
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    marginBottom: 24,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  triggerSurface: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    width: '48%',
    marginBottom: 10,
    overflow: 'hidden',
  },
  triggerButton: {
    minHeight: 66,
  },
  triggerContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 66,
    paddingHorizontal: 14,
  },
  iconBox: {
    alignItems: 'center',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  triggerLabel: {
    flex: 1,
    fontWeight: '600',
  },
  skipSurface: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  skipButton: {
    minHeight: 48,
  },
  whenHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 4,
    marginLeft: -8,
  },
  backButton: {
    margin: 0,
  },
  whenTitle: {
    flex: 1,
    fontWeight: '700',
  },
  whenOptions: {
    gap: 10,
  },
  whenSurface: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  whenButton: {
    minHeight: 68,
  },
  whenContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  whenCopy: {
    flex: 1,
    gap: 2,
  },
  whenLabel: {
    fontWeight: '600',
  },
  skipContent: {
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
});
