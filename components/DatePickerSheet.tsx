import { useAppMotion } from '@/hooks/useAppMotion';
import { appSymbolSource } from '@/components/AppSymbol';
import {
  clampToNow,
  combineDateAndTime,
} from '@/utils/logTimestamp';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Button,
  IconButton,
  SegmentedButtons,
  Surface,
  Text,
  TouchableRipple,
  useTheme,
} from 'react-native-paper';

type DatePickerSheetProps = {
  confirmLabel?: string;
  maximumDate: Date;
  minimumDate: Date;
  onConfirm: (date: Date) => void;
  onDismiss: () => void;
  selectionLabel?: string;
  subtitle?: string;
  title?: string;
  value: Date;
  visible: boolean;
  /**
   * Also pick a time of day. `onConfirm` then gets the full date and time,
   * kept within `minimumDate`..`maximumDate`; otherwise the start of the day.
   */
  withTime?: boolean;
};

type CalendarCell = {
  date: Date;
  inMonth: boolean;
};

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(first: Date, second: Date) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function startOfMinute(date: Date) {
  const copy = new Date(date);
  copy.setSeconds(0, 0);
  return copy;
}

function withinRange(date: Date, minimum: Date, maximum: Date) {
  const time = date.getTime();
  return time >= minimum.getTime() && time <= maximum.getTime();
}

function TimeStepper({
  canDecrease,
  canIncrease,
  label,
  onDecrease,
  onIncrease,
  value,
}: {
  canDecrease: boolean;
  canIncrease: boolean;
  label: string;
  onDecrease: () => void;
  onIncrease: () => void;
  value: ReactNode;
}) {
  return (
    <View style={styles.stepper}>
      <IconButton
        accessibilityLabel={`Increase ${label}`}
        disabled={!canIncrease}
        icon={appSymbolSource('chevron-up')}
        onPress={onIncrease}
        size={20}
        style={styles.stepperButton}
      />
      <Text variant='headlineSmall' style={styles.stepperValue}>
        {value}
      </Text>
      <IconButton
        accessibilityLabel={`Decrease ${label}`}
        disabled={!canDecrease}
        icon={appSymbolSource('chevron-down')}
        onPress={onDecrease}
        size={20}
        style={styles.stepperButton}
      />
    </View>
  );
}

function buildMonth(date: Date): CalendarCell[] {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const cellDate = new Date(gridStart);
    cellDate.setDate(gridStart.getDate() + index);
    return {
      date: cellDate,
      inMonth: cellDate.getMonth() === date.getMonth(),
    };
  });
}

export default function DatePickerSheet({
  confirmLabel = 'Use this date',
  maximumDate,
  minimumDate,
  onConfirm,
  onDismiss,
  selectionLabel = 'Selected date',
  subtitle = 'Pick a future date that feels meaningful and realistic.',
  title = 'Choose your quit date',
  value,
  visible,
  withTime = false,
}: DatePickerSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { reduceMotion } = useAppMotion();
  const initialDraft = (date: Date) =>
    withTime ? startOfMinute(date) : startOfDay(date);
  const [draft, setDraft] = useState(initialDraft(value));
  const [visibleMonth, setVisibleMonth] = useState(
    new Date(value.getFullYear(), value.getMonth(), 1),
  );

  useEffect(() => {
    if (!visible) return;
    setDraft(withTime ? startOfMinute(value) : startOfDay(value));
    setVisibleMonth(new Date(value.getFullYear(), value.getMonth(), 1));
  }, [value, visible, withTime]);

  // Keeps a time-mode draft inside the allowed range (never in the future
  // when maximumDate is now).
  const fitTime = (date: Date) => {
    const capped = clampToNow(date, maximumDate);
    return capped.getTime() < minimumDate.getTime()
      ? new Date(minimumDate)
      : startOfMinute(capped);
  };

  const selectDay = (date: Date) => {
    if (!withTime) {
      setDraft(startOfDay(date));
      return;
    }
    setDraft(
      fitTime(combineDateAndTime(date, draft.getHours(), draft.getMinutes())),
    );
  };

  const shiftTime = (hours: number, minutes: number) =>
    combineDateAndTime(draft, hours, minutes);
  const hour = draft.getHours();
  const minute = draft.getMinutes();
  const isPm = hour >= 12;
  const timeOptions = {
    hourUp: shiftTime((hour + 1) % 24, minute),
    hourDown: shiftTime((hour + 23) % 24, minute),
    minuteUp: shiftTime(hour, (minute + 1) % 60),
    minuteDown: shiftTime(hour, (minute + 59) % 60),
    am: shiftTime(isPm ? hour - 12 : hour, minute),
    pm: shiftTime(isPm ? hour : hour + 12, minute),
  };
  const allowed = (date: Date) => withinRange(date, minimumDate, maximumDate);

  const cells = useMemo(() => buildMonth(visibleMonth), [visibleMonth]);
  const minimum = startOfDay(minimumDate).getTime();
  const maximum = startOfDay(maximumDate).getTime();
  const previousMonthDisabled =
    new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0,
    ).getTime() < minimum;
  const nextMonthDisabled =
    new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      1,
    ).getTime() > maximum;

  return (
    <Modal
      animationType={reduceMotion ? 'fade' : 'slide'}
      onRequestClose={onDismiss}
      transparent
      visible={visible}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityLabel='Close date picker'
          accessibilityRole='button'
          onPress={onDismiss}
          style={styles.backdrop}
        />
        <Surface
          elevation={4}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            },
            withTime && { maxHeight: height * 0.94 },
          ]}
        >
          <ScrollView
            bounces={false}
            scrollEnabled={withTime}
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
          >
            <View style={[styles.handle, { backgroundColor: theme.colors.outlineVariant }]} />
            <Text variant='headlineSmall' style={styles.title}>
              {title}
            </Text>
            <Text
              variant='bodyMedium'
              style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
            >
              {subtitle}
            </Text>

            <View style={styles.monthHeader}>
              <IconButton
                accessibilityLabel='Previous month'
                disabled={previousMonthDisabled}
                icon={appSymbolSource('chevron-left')}
                onPress={() =>
                  setVisibleMonth(
                    (month) =>
                      new Date(month.getFullYear(), month.getMonth() - 1, 1),
                  )
                }
              />
              <Text variant='titleMedium' style={styles.monthLabel}>
                {visibleMonth.toLocaleDateString(undefined, {
                  month: 'long',
                  year: 'numeric',
                })}
              </Text>
              <IconButton
                accessibilityLabel='Next month'
                disabled={nextMonthDisabled}
                icon={appSymbolSource('chevron-right')}
                onPress={() =>
                  setVisibleMonth(
                    (month) =>
                      new Date(month.getFullYear(), month.getMonth() + 1, 1),
                  )
                }
              />
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((weekday, index) => (
                <Text
                  key={`${weekday}-${index}`}
                  variant='labelMedium'
                  style={[
                    styles.weekday,
                    { color: theme.colors.onSurfaceVariant },
                  ]}
                >
                  {weekday}
                </Text>
              ))}
            </View>

            <View style={styles.calendar}>
              {cells.map(({ date, inMonth }) => {
                const timestamp = startOfDay(date).getTime();
                const disabled =
                  !inMonth || timestamp < minimum || timestamp > maximum;
                const selected = sameDay(date, draft);
                return (
                  <View key={date.toISOString()} style={styles.cell}>
                    <TouchableRipple
                      // Remount on theme change: Android ripple hosts don't
                      // repaint background colors until pressed.
                      key={theme.dark ? 'dark' : 'light'}
                      accessibilityLabel={date.toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                      accessibilityRole='button'
                      accessibilityState={{ disabled, selected }}
                      borderless
                      disabled={disabled}
                      onPress={() => selectDay(date)}
                      style={[
                        styles.day,
                        selected && { backgroundColor: theme.colors.primary },
                      ]}
                    >
                      <Text
                        variant='bodyMedium'
                        style={{
                          color: selected
                            ? theme.colors.onPrimary
                            : disabled
                              ? theme.colors.onSurfaceDisabled
                              : theme.colors.onSurface,
                          fontWeight: selected ? '700' : '400',
                        }}
                      >
                        {inMonth ? date.getDate() : ''}
                      </Text>
                    </TouchableRipple>
                  </View>
                );
              })}
            </View>

            {withTime ? (
              <View style={styles.timeRow}>
                <TimeStepper
                  canDecrease={allowed(timeOptions.hourDown)}
                  canIncrease={allowed(timeOptions.hourUp)}
                  label='hour'
                  onDecrease={() => setDraft(timeOptions.hourDown)}
                  onIncrease={() => setDraft(timeOptions.hourUp)}
                  value={hour % 12 === 0 ? 12 : hour % 12}
                />
                <Text variant='headlineSmall' style={styles.timeSeparator}>
                  :
                </Text>
                <TimeStepper
                  canDecrease={allowed(timeOptions.minuteDown)}
                  canIncrease={allowed(timeOptions.minuteUp)}
                  label='minute'
                  onDecrease={() => setDraft(timeOptions.minuteDown)}
                  onIncrease={() => setDraft(timeOptions.minuteUp)}
                  value={String(minute).padStart(2, '0')}
                />
                <SegmentedButtons
                  density='small'
                  onValueChange={(period) =>
                    setDraft(period === 'pm' ? timeOptions.pm : timeOptions.am)
                  }
                  style={styles.period}
                  value={isPm ? 'pm' : 'am'}
                  buttons={[
                    {
                      value: 'am',
                      label: 'AM',
                      disabled: !allowed(timeOptions.am),
                    },
                    {
                      value: 'pm',
                      label: 'PM',
                      disabled: !allowed(timeOptions.pm),
                    },
                  ]}
                />
              </View>
            ) : null}

            <Surface
              elevation={0}
              style={[
                styles.selection,
                { backgroundColor: theme.colors.primaryContainer },
              ]}
            >
              <Text
                variant='labelMedium'
                style={{ color: theme.colors.onPrimaryContainer }}
              >
                {selectionLabel}
              </Text>
              <Text
                variant='titleMedium'
                style={[
                  styles.selectionValue,
                  { color: theme.colors.onPrimaryContainer },
                ]}
              >
                {draft.toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
                {withTime
                  ? `, ${draft.toLocaleTimeString(undefined, {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}`
                  : ''}
              </Text>
            </Surface>
          </ScrollView>

          <View style={styles.actions}>
            <Button mode='text' onPress={onDismiss}>
              Cancel
            </Button>
            <Button
              mode='contained'
              onPress={() =>
                onConfirm(withTime ? fitTime(draft) : startOfDay(draft))
              }
              style={styles.confirm}
            >
              {confirmLabel}
            </Button>
          </View>
        </Surface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8, 18, 14, 0.52)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  scroll: {
    flexGrow: 0,
  },
  handle: {
    alignSelf: 'center',
    borderRadius: 999,
    height: 4,
    marginBottom: 18,
    width: 42,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    lineHeight: 21,
    marginTop: 5,
  },
  monthHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  monthLabel: {
    fontWeight: '700',
    textAlign: 'center',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    paddingVertical: 8,
    textAlign: 'center',
  },
  calendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    alignItems: 'center',
    aspectRatio: 1,
    justifyContent: 'center',
    width: `${100 / 7}%`,
  },
  day: {
    alignItems: 'center',
    borderRadius: 999,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  timeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 8,
  },
  stepper: {
    alignItems: 'center',
  },
  stepperButton: {
    margin: 0,
  },
  stepperValue: {
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    minWidth: 44,
    textAlign: 'center',
  },
  timeSeparator: {
    fontWeight: '700',
  },
  period: {
    marginLeft: 12,
    width: 120,
  },
  selection: {
    borderRadius: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  selectionValue: {
    fontWeight: '700',
    marginTop: 2,
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
    marginTop: 12,
  },
  confirm: {
    borderRadius: 999,
  },
});
