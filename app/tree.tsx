import { AppSymbol, appSymbolSource } from '@/components/AppSymbol';
import { PlantNameSheet } from '@/components/PlantSheets';
import { PlantView } from '@/components/PlantView';
import {
  EmptyState,
  PremiumCard,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  SkeletonCard,
  StatTile,
} from '@/components/ui';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { getHomeSnapshot, type HomeSnapshot } from '@/services/homeSnapshotService';
import { savePlantName } from '@/services/plantService';
import type { AppTheme } from '@/theme';
import { formatMoney } from '@/utils/currency';
import { haptics } from '@/utils/haptics';
import { PLANT_STAGES } from '@/utils/plant';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Text, useTheme } from 'react-native-paper';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/home');
}

export default function TreePage() {
  const theme = useTheme<AppTheme>();
  const [snapshot, setSnapshot] = useState<HomeSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [waterKey, setWaterKey] = useState(0);
  const [naming, setNaming] = useState(false);
  const [message, setMessage] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const next = await getHomeSnapshot();
      if (id === requestId.current) setSnapshot(next);
    } catch (error) {
      console.error('Error loading the plant journey:', error);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);
  useLiveRefresh(load);

  const plant = snapshot?.plant ?? null;
  const back = (
    <IconButton
      accessibilityLabel='Back'
      icon={appSymbolSource('chevron-left')}
      mode='contained-tonal'
      onPress={goBack}
    />
  );

  if (!plant || !snapshot) {
    return (
      <ScreenContainer>
        <ScreenHeader action={back} title='Your plant' />
        {loading ? (
          <SkeletonCard />
        ) : (
          <EmptyState
            actionLabel='Try again'
            icon='sprout'
            message='Your records are safe. Please try again in a moment.'
            onAction={() => void load()}
            title='Your plant could not be loaded'
          />
        )}
      </ScreenContainer>
    );
  }

  const { model } = plant;
  const thirsty = model.state === 'thirsty';
  const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

  return (
    <>
      <ScreenContainer style={styles.screen}>
        <ScreenHeader
          action={
            <View style={styles.headerActions}>
              <IconButton
                accessibilityLabel='Rename your plant'
                icon={appSymbolSource('edit')}
                mode='contained-tonal'
                onPress={() => setNaming(true)}
              />
              {back}
            </View>
          }
          subtitle={`${model.goodDays} good ${model.goodDays === 1 ? 'day' : 'days'}`}
          title={plant.name ?? 'Your plant'}
        />
        {message ? (
          <Text style={[styles.message, { color: theme.colors.error }]}>{message}</Text>
        ) : null}

        <Pressable
          accessibilityLabel={`${model.stage.name}. Water your plant`}
          accessibilityRole='button'
          onPress={() => {
            haptics.tap();
            setWaterKey((key) => key + 1);
          }}
        >
          <LinearGradient
            colors={[theme.appColors.plantTop, theme.appColors.plantBottom]}
            style={styles.hero}
          >
            <PlantView
              size={240}
              stage={model.stage.id}
              sway
              thirsty={thirsty}
              waterKey={waterKey}
            />
            <Text variant='headlineSmall'>{model.stage.name}</Text>
            <Text style={[styles.centered, { color: theme.colors.onSurfaceVariant }]}>
              {thirsty
                ? 'Thirsty today. It will perk up tomorrow.'
                : model.nextStage
                  ? `${model.goodDaysToNext} good ${model.goodDaysToNext === 1 ? 'day' : 'days'} to ${model.nextStage.name}`
                  : 'Fully grown'}
            </Text>
            <View style={styles.bar}>
              <ProgressBar progress={model.progress} />
            </View>
          </LinearGradient>
        </Pressable>

        <View style={styles.tiles}>
          <StatTile
            accessibilityLabel={`Best run of good days: ${days(model.bestGoodStreak)}`}
            icon='fire'
            label='Best run of good days'
            value={days(model.bestGoodStreak)}
          />
          <StatTile
            accessibilityLabel={`${model.blooms} blooms from cravings beaten`}
            icon='flower'
            label='Blooms'
            value={model.blooms}
          />
          <StatTile
            accessibilityLabel='Saved in total'
            icon='wallet-outline'
            label='Saved in total'
            value={formatMoney(model.savedTotalCents / 100, snapshot.currencyCode, {
              compact: true,
            })}
          />
        </View>

        <SectionHeader title='Growth stages' />
        <PremiumCard>
          {PLANT_STAGES.map((stage) => {
            const reached = model.goodDays >= stage.minGoodDays;
            const isNext = stage.id === model.nextStage?.id;
            const reachedAt = plant.stageReachedAt[stage.id];
            const detail = reached
              ? reachedAt
                ? `Reached ${new Date(reachedAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}`
                : 'Where it all starts'
              : isNext
                ? `${model.goodDaysToNext} good ${model.goodDaysToNext === 1 ? 'day' : 'days'} to go`
                : days(stage.minGoodDays);
            return (
              <View
                accessible
                accessibilityLabel={`${stage.name}. ${detail}`}
                key={stage.id}
                style={styles.stage}
              >
                <View style={!reached && styles.locked}>
                  <PlantView size={52} stage={stage.id} />
                </View>
                <View style={styles.flex}>
                  <Text
                    variant='titleSmall'
                    style={!reached && !isNext && { color: theme.colors.onSurfaceVariant }}
                  >
                    {stage.name}
                  </Text>
                  <Text
                    variant='bodySmall'
                    style={{
                      color: isNext ? theme.colors.primary : theme.colors.onSurfaceVariant,
                    }}
                  >
                    {detail}
                  </Text>
                </View>
                <AppSymbol
                  name={reached ? 'check' : 'lock'}
                  size={18}
                  color={reached ? theme.colors.primary : theme.colors.outline}
                />
              </View>
            );
          })}
        </PremiumCard>

        <PremiumCard style={styles.how}>
          <Text variant='titleMedium'>How it grows</Text>
          <Text style={[styles.howCopy, { color: theme.colors.onSurfaceVariant }]}>
            {snapshot.hasPlan
              ? 'A day within your plan’s target is a good day.'
              : 'A day with fewer cigarettes than usual is a good day.'}{' '}
            Every craving you ride out adds a bloom. A hard day only makes it thirsty until
            tomorrow. It never shrinks.
          </Text>
        </PremiumCard>
      </ScreenContainer>
      <PlantNameSheet
        initialName={plant.name}
        onDismiss={() => setNaming(false)}
        onSave={(name) => {
          setNaming(false);
          void savePlantName(name).then((result) =>
            setMessage(result.success ? '' : 'The name could not be saved. Please try again.'),
          );
        }}
        visible={naming}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { paddingBottom: 48 },
  headerActions: { flexDirection: 'row' },
  hero: {
    alignItems: 'center',
    borderRadius: 32,
    gap: 4,
    overflow: 'hidden',
    padding: 18,
  },
  centered: { textAlign: 'center' },
  bar: { marginTop: 12, maxWidth: 280, width: '100%' },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 12 },
  stage: { alignItems: 'center', flexDirection: 'row', gap: 14, paddingVertical: 6 },
  locked: { opacity: 0.3 },
  how: { marginTop: 12 },
  howCopy: { marginTop: 6 },
  message: { marginBottom: 12 },
});
