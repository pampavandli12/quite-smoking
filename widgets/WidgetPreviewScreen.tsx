import { ErrorWidget } from '@/widgets/ErrorWidget';
import { LargeWidget } from '@/widgets/LargeWidget';
import { MediumWidget } from '@/widgets/MediumWidget';
import { toWidgetPlant } from '@/widgets/PlantPanel';
import { QuickCravingWidget } from '@/widgets/QuickCravingWidget';
import { SmallWidget } from '@/widgets/SmallWidget';
import { darkPalette, lightPalette } from '@/widgets/theme';
import { LOAD_ERROR_VIEW, type WidgetView } from '@/widgets/views';
import { handleWidgetClick } from '@/widgets/widgetActions';
import { getHomeSnapshot, type HomeSnapshot } from '@/services/homeSnapshotService';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { WidgetPreview } from 'react-native-android-widget';
import { Button, SegmentedButtons, Text } from 'react-native-paper';

// Dev-only screen: renders the real widget JSX through the library's
// WidgetPreview (same tree-to-RemoteViews conversion the real home-screen
// widgets use), so layout/sizing/click-flow can be checked with a normal
// Metro fast refresh instead of a full native rebuild + re-add cycle.
// WidgetPreview sizes are in dp, the same unit as app.config.js.
const EMPTY_SNAPSHOT: HomeSnapshot = {
  today: 0,
  yesterday: 0,
  logs: [],
  weekly: [0, 0, 0, 0, 0, 0, 0],
  streak: 0,
  dailyTarget: 0,
  moneySaved: 0,
  currencyCode: 'USD',
  motivation: null,
  hasPlan: false,
  plant: null,
};

export default function WidgetPreviewScreen() {
  const [snapshot, setSnapshot] = useState<HomeSnapshot>(EMPTY_SNAPSHOT);
  const [scheme, setScheme] = useState<'light' | 'dark'>('light');
  const [mediumSize, setMediumSize] = useState<'min' | 'max'>('min');
  const [largeSize, setLargeSize] = useState<'min' | 'max'>('min');
  const [mediumView, setMediumView] = useState<WidgetView>({ kind: 'default' });
  const [largeView, setLargeView] = useState<WidgetView>({ kind: 'default' });

  const refresh = useCallback(async () => {
    setSnapshot(await getHomeSnapshot());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const palette = scheme === 'dark' ? darkPalette : lightPalette;

  const onMediumClick = useCallback(
    async (props: { clickAction?: string; clickActionData?: Record<string, unknown> }) => {
      const next = await handleWidgetClick(props.clickAction, props.clickActionData);
      setMediumView(next);
      await refresh();
    },
    [refresh],
  );

  const onLargeClick = useCallback(
    async (props: { clickAction?: string; clickActionData?: Record<string, unknown> }) => {
      const next = await handleWidgetClick(props.clickAction, props.clickActionData);
      setLargeView(next);
      await refresh();
    },
    [refresh],
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.toolbar}>
        <SegmentedButtons
          value={scheme}
          onValueChange={(value) => setScheme(value as 'light' | 'dark')}
          buttons={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <Button mode='outlined' onPress={() => void refresh()} style={styles.refreshButton}>
          Refresh data
        </Button>
      </View>
      <Text variant='bodySmall' style={styles.meta}>
        today={snapshot.today} dailyTarget={snapshot.dailyTarget} streak={snapshot.streak}
      </Text>

      <Text variant='titleMedium' style={styles.sectionTitle}>
        Small (140×140dp, fixed)
      </Text>
      <View style={styles.previewWrap}>
        <WidgetPreview
          width={140}
          height={140}
          showBorder
          highlightClickableAreas
          renderWidget={() => (
            <SmallWidget
              today={snapshot.today}
              dailyTarget={snapshot.dailyTarget}
              streak={snapshot.streak}
              plant={toWidgetPlant(snapshot)}
              palette={palette}
            />
          )}
        />
      </View>

      <Text variant='titleMedium' style={styles.sectionTitle}>
        Medium (250×{mediumSize === 'min' ? 200 : 310}dp)
      </Text>
      <View style={styles.row}>
        <SegmentedButtons
          value={mediumSize}
          onValueChange={(value) => setMediumSize(value as 'min' | 'max')}
          buttons={[
            { value: 'min', label: 'Min height' },
            { value: 'max', label: 'Max height' },
          ]}
          style={styles.flexItem}
        />
      </View>
      <View style={styles.row}>
        <Button mode={mediumView.kind === 'default' ? 'contained' : 'outlined'} onPress={() => setMediumView({ kind: 'default' })}>
          Default
        </Button>
        <Button mode={mediumView.kind === 'picker' ? 'contained' : 'outlined'} onPress={() => setMediumView({ kind: 'picker' })}>
          Picker
        </Button>
        <Button
          mode={mediumView.kind === 'confirmation' ? 'contained' : 'outlined'}
          onPress={() => setMediumView({ kind: 'confirmation', triggerLabel: 'Stress', logId: 0 })}
        >
          Confirmation
        </Button>
        <Button mode={mediumView.kind === 'error' ? 'contained' : 'outlined'} onPress={() => setMediumView(LOAD_ERROR_VIEW)}>
          Error
        </Button>
      </View>
      <View style={styles.previewWrap}>
        <WidgetPreview
          width={250}
          height={mediumSize === 'min' ? 200 : 310}
          showBorder
          highlightClickableAreas
          onClick={(props) => void onMediumClick(props)}
          renderWidget={() =>
            mediumView.kind === 'error' ? (
              <ErrorWidget palette={palette} view={mediumView} />
            ) : (
              <MediumWidget
                today={snapshot.today}
                dailyTarget={snapshot.dailyTarget}
                streak={snapshot.streak}
                plant={toWidgetPlant(snapshot)}
                palette={palette}
                view={mediumView}
              />
            )
          }
        />
      </View>

      <Text variant='titleMedium' style={styles.sectionTitle}>
        Large (250×{largeSize === 'min' ? 380 : 460}dp)
      </Text>
      <View style={styles.row}>
        <SegmentedButtons
          value={largeSize}
          onValueChange={(value) => setLargeSize(value as 'min' | 'max')}
          buttons={[
            { value: 'min', label: 'Min height' },
            { value: 'max', label: 'Max height' },
          ]}
          style={styles.flexItem}
        />
      </View>
      <View style={styles.row}>
        <Button mode={largeView.kind === 'default' ? 'contained' : 'outlined'} onPress={() => setLargeView({ kind: 'default' })}>
          Default
        </Button>
        <Button mode={largeView.kind === 'picker' ? 'contained' : 'outlined'} onPress={() => setLargeView({ kind: 'picker' })}>
          Picker
        </Button>
        <Button
          mode={largeView.kind === 'confirmation' ? 'contained' : 'outlined'}
          onPress={() => setLargeView({ kind: 'confirmation', triggerLabel: 'Stress', logId: 0 })}
        >
          Confirmation
        </Button>
        <Button mode={largeView.kind === 'error' ? 'contained' : 'outlined'} onPress={() => setLargeView(LOAD_ERROR_VIEW)}>
          Error
        </Button>
      </View>
      <View style={styles.previewWrap}>
        <WidgetPreview
          width={250}
          height={largeSize === 'min' ? 380 : 460}
          showBorder
          highlightClickableAreas
          onClick={(props) => void onLargeClick(props)}
          renderWidget={() =>
            largeView.kind === 'error' ? (
              <ErrorWidget palette={palette} view={largeView} />
            ) : (
              <LargeWidget
                today={snapshot.today}
                dailyTarget={snapshot.dailyTarget}
                streak={snapshot.streak}
                plant={toWidgetPlant(snapshot)}
                moneySaved={snapshot.moneySaved}
                currencyCode={snapshot.currencyCode}
                palette={palette}
                view={largeView}
              />
            )
          }
        />
      </View>

      <Text variant='titleMedium' style={styles.sectionTitle}>
        Quick craving (250×50dp, fixed)
      </Text>
      <View style={styles.previewWrap}>
        <WidgetPreview
          width={250}
          height={50}
          showBorder
          highlightClickableAreas
          renderWidget={() => <QuickCravingWidget palette={palette} />}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8, paddingBottom: 60 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  refreshButton: { marginLeft: 8 },
  meta: { marginBottom: 8 },
  sectionTitle: { marginTop: 20, marginBottom: 6, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  flexItem: { flex: 1 },
  previewWrap: { alignItems: 'flex-start' },
});
