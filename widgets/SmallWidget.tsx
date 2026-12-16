'use no memo';

import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { ProgressRingWidget } from './ProgressRingWidget';
import { goodDaysLabel, PlantImage, todayLabel, type WidgetPlant } from './PlantPanel';
import type { WidgetPalette } from './theme';

export type SmallWidgetProps = {
  today: number;
  dailyTarget: number;
  streak: number;
  plant: WidgetPlant | null;
  palette: WidgetPalette;
};

// Read-only. Tapping opens the app on Home.
export function SmallWidget({ today, dailyTarget, streak, plant, palette }: SmallWidgetProps) {
  const progress = dailyTarget > 0 ? today / dailyTarget : today > 0 ? 1 : 0;

  if (plant) {
    return (
      <FlexWidget
        clickAction='OPEN_URI'
        clickActionData={{ uri: 'quitsmoking://home' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: palette.primaryContainer,
          borderRadius: 24,
          padding: 10,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PlantImage plant={plant} palette={palette} size={78} />
        <TextWidget
          text={goodDaysLabel(plant.goodDays)}
          style={{ fontSize: 14, fontWeight: '800', color: palette.onPrimaryContainer, marginTop: 2 }}
          maxLines={1}
        />
        <TextWidget
          text={todayLabel(today, plant.target)}
          style={{ fontSize: 11, color: palette.onPrimaryContainer }}
          maxLines={1}
        />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget
      clickAction='OPEN_URI'
      clickActionData={{ uri: 'quitsmoking://home' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: palette.primaryContainer,
        borderRadius: 24,
        padding: 14,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ProgressRingWidget
        progress={progress}
        size={64}
        strokeWidth={7}
        trackColor={palette.cardSurface}
        fillColor={palette.primary}
      >
        <FlexWidget style={{ alignItems: 'center', justifyContent: 'center' }}>
          <TextWidget
            text={String(today)}
            style={{ fontSize: 22, fontWeight: '800', color: palette.onPrimaryContainer }}
          />
          <TextWidget
            text={`of ${dailyTarget || '—'}`}
            style={{ fontSize: 9, color: palette.onPrimaryContainer }}
          />
        </FlexWidget>
      </ProgressRingWidget>
      <TextWidget
        text={`${streak} smoke-free day${streak === 1 ? '' : 's'}`}
        style={{
          fontSize: 11,
          fontWeight: '600',
          color: palette.onPrimaryContainer,
          marginTop: 8,
          textAlign: 'center',
        }}
        maxLines={2}
      />
    </FlexWidget>
  );
}
