'use no memo';

import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { ProgressRingWidget } from './ProgressRingWidget';
import type { WidgetPalette } from './theme';

export type SmallWidgetProps = {
  today: number;
  dailyTarget: number;
  streak: number;
  palette: WidgetPalette;
};

// Read-only: ring + streak, matches screenshot 7. Tapping opens the app on Home.
export function SmallWidget({ today, dailyTarget, streak, palette }: SmallWidgetProps) {
  const progress = dailyTarget > 0 ? today / dailyTarget : today > 0 ? 1 : 0;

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
