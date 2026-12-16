import { PlantView } from '@/components/PlantView';
import { BottomSheet } from '@/components/ui';
import type { CheckInStatus } from '@/db/plantQueries';
import { PLANT_NAME_MAX_LENGTH, type PlantSnapshot } from '@/services/plantService';
import { dayStart } from '@/utils/dayKey';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Text, TextInput, useTheme } from 'react-native-paper';

/** Shown once to people who used the app before the plant existed. */
export function PlantIntroSheet({
  plant,
  visible,
  onDone,
}: {
  plant: PlantSnapshot;
  visible: boolean;
  onDone: () => void;
}) {
  const theme = useTheme();
  const { goodDays, stage } = plant.model;
  return (
    <BottomSheet onDismiss={onDone} visible={visible}>
      <View style={styles.centered}>
        <PlantView stage={stage.id} size={180} sway />
        <Text accessibilityRole='header' variant='headlineSmall' style={styles.text}>
          Meet your plant
        </Text>
        <Text
          variant='bodyLarge'
          style={[styles.text, { color: theme.colors.onSurfaceVariant }]}
        >
          {goodDays > 0
            ? `We grew it from your history: ${goodDays} good ${goodDays === 1 ? 'day' : 'days'}.`
            : 'It starts as a seed and grows with every good day.'}{' '}
          It never shrinks, even after a hard day. All your records are unchanged.
        </Text>
        <Button
          contentStyle={styles.button}
          mode='contained'
          onPress={onDone}
          style={styles.primary}
        >
          Continue
        </Button>
      </View>
    </BottomSheet>
  );
}

function dayLabel(key: string) {
  return new Date(dayStart(key)).toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function CatchUpSheet({
  days,
  visible,
  saving,
  onAnswer,
  onSkip,
  onDismiss,
}: {
  days: string[];
  visible: boolean;
  saving: boolean;
  onAnswer: (answers: { day: string; status: CheckInStatus }[]) => void;
  onSkip: () => void;
  onDismiss: () => void;
}) {
  const theme = useTheme();
  const [picking, setPicking] = useState(false);
  const [hardDays, setHardDays] = useState<ReadonlySet<string>>(new Set());

  const toggle = (day: string) =>
    setHardDays((current) => {
      const next = new Set(current);
      if (!next.delete(day)) next.add(day);
      return next;
    });

  return (
    <BottomSheet onDismiss={onDismiss} visible={visible}>
      <Text accessibilityRole='header' variant='headlineSmall'>
        Welcome back
      </Text>
      <Text
        variant='bodyLarge'
        style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
      >
        {picking
          ? 'Select the days when you had a few more. The rest will count as on track.'
          : `Were the last ${days.length} days you didn’t record on track?`}
      </Text>
      {picking ? (
        <>
          {days.map((day) => (
            <Checkbox.Item
              key={day}
              label={dayLabel(day)}
              onPress={() => toggle(day)}
              status={hardDays.has(day) ? 'checked' : 'unchecked'}
              style={styles.day}
            />
          ))}
          <Button
            contentStyle={styles.button}
            disabled={saving}
            mode='contained'
            onPress={() =>
              onAnswer(
                days.map((day) => ({
                  day,
                  status: hardDays.has(day) ? 'had_more' : 'on_track',
                })),
              )
            }
            style={styles.primary}
          >
            Save
          </Button>
        </>
      ) : (
        <View style={styles.choices}>
          <Button
            contentStyle={styles.button}
            disabled={saving}
            mode='contained'
            onPress={() =>
              onAnswer(days.map((day) => ({ day, status: 'on_track' as const })))
            }
            style={styles.choice}
          >
            All on track
          </Button>
          <Button
            contentStyle={styles.button}
            disabled={saving}
            mode='contained-tonal'
            onPress={() => setPicking(true)}
            style={styles.choice}
          >
            Some weren’t
          </Button>
        </View>
      )}
      <Button disabled={saving} mode='text' onPress={onSkip}>
        Skip, don’t count these days
      </Button>
    </BottomSheet>
  );
}

export function PlantNameSheet({
  initialName,
  visible,
  onSave,
  onDismiss,
}: {
  initialName: string | null;
  visible: boolean;
  onSave: (name: string) => void;
  onDismiss: () => void;
}) {
  const theme = useTheme();
  const [name, setName] = useState(initialName ?? '');
  return (
    <BottomSheet onDismiss={onDismiss} visible={visible}>
      <Text accessibilityRole='header' variant='headlineSmall'>
        Name your plant
      </Text>
      <Text
        variant='bodyLarge'
        style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
      >
        Someone or something you’re doing this for.
      </Text>
      <TextInput
        accessibilityLabel='Plant name'
        autoFocus
        maxLength={PLANT_NAME_MAX_LENGTH}
        mode='outlined'
        onChangeText={setName}
        onSubmitEditing={() => onSave(name)}
        placeholder='e.g. Hope'
        returnKeyType='done'
        value={name}
      />
      <Button
        contentStyle={styles.button}
        mode='contained'
        onPress={() => onSave(name)}
        style={styles.primary}
      >
        Save
      </Button>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', gap: 10 },
  text: { textAlign: 'center' },
  subtitle: { marginBottom: 16, marginTop: 6 },
  button: { minHeight: 54 },
  primary: { alignSelf: 'stretch', borderRadius: 28, marginTop: 14 },
  choices: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  choice: { borderRadius: 28, flex: 1 },
  day: { paddingHorizontal: 0 },
});
