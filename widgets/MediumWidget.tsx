'use no memo';

import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { widgetIconSvg } from './icons';
import { goodDaysLabel, PlantImage, todayLabel, type WidgetPlant } from './PlantPanel';
import { ProgressRingWidget } from './ProgressRingWidget';
import { TriggerGrid } from './TriggerGrid';
import type { WidgetPalette } from './theme';
import type { WidgetView } from './views';

// Errors are drawn by ErrorWidget instead.
export type MediumWidgetView = Exclude<WidgetView, { kind: 'error' }>;

export type MediumWidgetProps = {
  today: number;
  dailyTarget: number;
  streak: number;
  plant: WidgetPlant | null;
  palette: WidgetPalette;
  view: MediumWidgetView;
};

function Card({
  palette,
  center = false,
  children,
}: {
  palette: WidgetPalette;
  center?: boolean;
  children: any;
}) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: palette.cardSurface,
        borderRadius: 22,
        padding: 14,
        // The card's size is fixed to fit the tallest state (the trigger
        // picker); center the shorter default/confirmation content instead
        // of letting it sit pinned to the top with dead space below.
        justifyContent: center ? 'center' : 'flex-start',
      }}
    >
      {children}
    </FlexWidget>
  );
}

// The plant (or the ring, when the plant can't be read) sits inside its own small
// colored square panel, with the title/streak text outside it on the plain card
// (unlike the large widget, where the panel spans the full row).
function RingPanel({ palette, children }: { palette: WidgetPalette; children: any }) {
  return (
    <FlexWidget
      style={{
        width: 72,
        height: 72,
        borderRadius: 18,
        backgroundColor: palette.primaryContainer,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </FlexWidget>
  );
}

function TodayPanel({
  today,
  progress,
  plant,
  palette,
}: {
  today: number;
  progress: number;
  plant: WidgetPlant | null;
  palette: WidgetPalette;
}) {
  return (
    <RingPanel palette={palette}>
      {plant ? (
        <PlantImage plant={plant} palette={palette} size={66} />
      ) : (
        <ProgressRingWidget
          progress={progress}
          size={48}
          strokeWidth={5}
          trackColor={palette.cardSurface}
          fillColor={palette.primary}
        >
          <TextWidget text={String(today)} style={{ fontSize: 16, fontWeight: '800', color: palette.onSurface }} />
        </ProgressRingWidget>
      )}
    </RingPanel>
  );
}

function SmokedButton({ palette }: { palette: WidgetPalette }) {
  return (
    <FlexWidget
      clickAction='OPEN_PICKER'
      style={{
        height: 44,
        width: 'match_parent',
        marginTop: 10,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: palette.outlineVariant,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
      }}
    >
      <SvgWidget svg={widgetIconSvg('plus', palette.onSurface, 16)} style={{ width: 16, height: 16 }} />
      <TextWidget
        text='I smoked'
        style={{ fontSize: 14, fontWeight: '600', color: palette.onSurface, marginLeft: 6 }}
      />
    </FlexWidget>
  );
}

export function MediumWidget({
  today,
  dailyTarget,
  streak,
  plant,
  palette,
  view,
}: MediumWidgetProps) {
  const progress = dailyTarget > 0 ? today / dailyTarget : today > 0 ? 1 : 0;

  if (view.kind === 'picker') {
    return (
      <Card palette={palette}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text="What's your trigger?"
              style={{ fontSize: 14, fontWeight: '700', color: palette.onSurface }}
            />
          </FlexWidget>
          <FlexWidget
            clickAction='DISMISS_PICKER'
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: palette.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <SvgWidget svg={widgetIconSvg('close', palette.onPrimaryContainer, 14)} style={{ width: 14, height: 14 }} />
          </FlexWidget>
        </FlexWidget>
        <FlexWidget style={{ flex: 1, height: 0, width: 'match_parent', marginTop: 8 }}>
          <TriggerGrid palette={palette} columns={4} />
        </FlexWidget>
      </Card>
    );
  }

  if (view.kind === 'confirmation') {
    return (
      <Card palette={palette} center>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text={view.triggerLabel ? `Logged: ${view.triggerLabel}` : 'Logged'}
              style={{ fontSize: 14, fontWeight: '700', color: palette.primary }}
              maxLines={1}
              truncate='END'
            />
          </FlexWidget>
          <FlexWidget
            clickAction='UNDO_LOG'
            clickActionData={{ logId: view.logId }}
            style={{
              borderRadius: 999,
              borderWidth: 1,
              borderColor: palette.outlineVariant,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <TextWidget text='Undo' style={{ fontSize: 11, fontWeight: '700', color: palette.onSurface }} />
          </FlexWidget>
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', marginTop: 10 }}>
          <TodayPanel today={today} progress={progress} plant={plant} palette={palette} />
          <FlexWidget style={{ flex: 1, marginLeft: 12 }}>
            <TextWidget
              text={streak === 0 ? 'A new streak starts now.' : 'Tomorrow is a fresh chance.'}
              style={{ fontSize: 11, color: palette.onSurfaceVariant }}
              maxLines={2}
              truncate='END'
            />
            <TextWidget
              text={
                plant
                  ? todayLabel(today, plant.target)
                  : `${streak} smoke-free day${streak === 1 ? '' : 's'}`
              }
              style={{ fontSize: 11, fontWeight: '600', color: palette.onSurface, marginTop: 4 }}
              maxLines={1}
              truncate='END'
            />
          </FlexWidget>
        </FlexWidget>
        <SmokedButton palette={palette} />
      </Card>
    );
  }

  return (
    <Card palette={palette} center>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        <TodayPanel today={today} progress={progress} plant={plant} palette={palette} />
        <FlexWidget style={{ flex: 1, marginLeft: 12 }}>
          <TextWidget
            text={plant ? goodDaysLabel(plant.goodDays) : 'Your daily rhythm'}
            style={{ fontSize: 14, fontWeight: '700', color: palette.onSurface }}
            maxLines={1}
            truncate='END'
          />
          {plant ? (
            <TextWidget
              text={todayLabel(today, plant.target)}
              style={{ fontSize: 12, color: palette.onSurfaceVariant, marginTop: 2 }}
              maxLines={1}
              truncate='END'
            />
          ) : null}
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <SvgWidget svg={widgetIconSvg('fire', palette.primary, 14)} style={{ width: 14, height: 14 }} />
            <TextWidget
              text={`${streak} smoke-free day${streak === 1 ? '' : 's'}`}
              style={{ fontSize: 11, fontWeight: '600', color: palette.onSurface, marginLeft: 4 }}
              maxLines={1}
              truncate='END'
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
      <SmokedButton palette={palette} />
    </Card>
  );
}
