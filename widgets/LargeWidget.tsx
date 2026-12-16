'use no memo';

import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { widgetIconSvg } from './icons';
import { goodDaysLabel, PlantImage, type WidgetPlant } from './PlantPanel';
import { ProgressRingWidget } from './ProgressRingWidget';
import { TriggerGrid } from './TriggerGrid';
import type { WidgetPalette } from './theme';
import type { WidgetView } from './views';
import { formatMoney, type CurrencyCode } from '@/utils/currency';

// Errors are drawn by ErrorWidget instead.
export type LargeWidgetView = Exclude<WidgetView, { kind: 'error' }>;

export type LargeWidgetProps = {
  today: number;
  dailyTarget: number;
  streak: number;
  plant: WidgetPlant | null;
  moneySaved: number;
  currencyCode: CurrencyCode;
  palette: WidgetPalette;
  view: LargeWidgetView;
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
        borderRadius: 24,
        padding: 16,
        // This library's FlexWidget is a thin LinearLayout wrapper, not a real
        // flexbox: justifyContent here just sets the layout's own gravity, which
        // reliably centers its whole child stack as one group. A nested
        // flex:1 + justifyContent:'center' wrapper (to pin a header while
        // centering the rest) is a much less-tested combination and was the
        // source of real rendering bugs - keep this to one level.
        justifyContent: center ? 'center' : 'flex-start',
      }}
    >
      {children}
    </FlexWidget>
  );
}

// A solid, high-contrast circular backing behind the ring - guarantees the
// ring reads clearly against the green panel regardless of how the SVG
// track stroke itself renders on-device.
function RingBacking({ palette, size, children }: { palette: WidgetPalette; size: number; children: any }) {
  return (
    <FlexWidget
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: palette.cardSurface,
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
  dailyTarget,
  progress,
  plant,
  palette,
}: {
  today: number;
  dailyTarget: number;
  progress: number;
  plant: WidgetPlant | null;
  palette: WidgetPalette;
}) {
  if (plant) return <PlantImage plant={plant} palette={palette} size={68} />;
  return (
    <RingBacking palette={palette} size={64}>
      <ProgressRingWidget
        progress={progress}
        size={58}
        strokeWidth={6}
        trackColor={palette.ringTrack}
        fillColor={palette.primary}
      >
        <TextWidget text={String(today)} style={{ fontSize: 18, fontWeight: '800', color: palette.onSurface }} />
        <TextWidget text={`of ${dailyTarget || '—'}`} style={{ fontSize: 8, color: palette.onSurfaceVariant }} />
      </ProgressRingWidget>
    </RingBacking>
  );
}

function MetricTile({
  icon,
  label,
  value,
  palette,
  variant = 'filled',
}: {
  icon: Parameters<typeof widgetIconSvg>[0];
  label: string;
  value: string;
  palette: WidgetPalette;
  variant?: 'filled' | 'outline';
}) {
  const filled = variant === 'filled';
  return (
    <FlexWidget
      style={{
        flex: 1,
        // Width must be 0 for equal-weight siblings to truly split evenly -
        // see the note in TriggerGrid.tsx's TriggerTile for why.
        width: 0,
        marginHorizontal: 4,
        padding: 10,
        borderRadius: 14,
        backgroundColor: filled ? palette.primaryContainer : palette.cardSurface,
        borderWidth: filled ? 0 : 1,
        borderColor: palette.outlineVariant,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <SvgWidget svg={widgetIconSvg(icon, palette.primary, 14)} style={{ width: 14, height: 14 }} />
        <TextWidget
          text={label}
          style={{
            fontSize: 11,
            color: filled ? palette.onPrimaryContainer : palette.onSurfaceVariant,
            marginLeft: 4,
          }}
          maxLines={1}
        />
      </FlexWidget>
      <TextWidget
        text={value}
        style={{
          fontSize: 16,
          fontWeight: '800',
          color: filled ? palette.onPrimaryContainer : palette.onSurface,
          marginTop: 4,
        }}
        maxLines={1}
      />
    </FlexWidget>
  );
}

// The plant replaces the ring, so today's count moves here; the streak stays in the panel.
function FirstMetric({
  today,
  streak,
  plant,
  palette,
}: {
  today: number;
  streak: number;
  plant: WidgetPlant | null;
  palette: WidgetPalette;
}) {
  return plant ? (
    <MetricTile
      icon='leaf'
      label='Today'
      value={plant.target === null ? `${today} smoked` : `${today} of ${plant.target}`}
      palette={palette}
    />
  ) : (
    <MetricTile icon='fire' label='Current streak' value={`${streak} days`} palette={palette} />
  );
}

// The plant and its copy sit inside their own light, full-width
// panel in the reference designs (distinct from the plain card background the
// buttons/metrics sit on below it) — not just a bare ring floating on the card.
function RingPanel({
  palette,
  marginTop = 0,
  children,
}: {
  palette: WidgetPalette;
  marginTop?: number;
  children: any;
}) {
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: palette.primaryContainer,
        borderRadius: 20,
        padding: 12,
        marginTop,
      }}
    >
      {children}
    </FlexWidget>
  );
}

function SmokedFullWidthButton({ palette }: { palette: WidgetPalette }) {
  return (
    <FlexWidget
      clickAction='OPEN_PICKER'
      style={{
        height: 48,
        width: 'match_parent',
        marginTop: 14,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: palette.outlineVariant,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
      }}
    >
      <SvgWidget svg={widgetIconSvg('plus', palette.onSurface, 15)} style={{ width: 15, height: 15 }} />
      <TextWidget
        text='I smoked'
        style={{ fontSize: 13, fontWeight: '700', color: palette.onSurface, marginLeft: 6 }}
      />
    </FlexWidget>
  );
}

function ActionButtons({ palette }: { palette: WidgetPalette }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 14 }}>
      <FlexWidget
        clickAction='OPEN_URI'
        clickActionData={{ uri: 'quitsmoking://rescue' }}
        style={{
          flex: 1,
          width: 0,
          height: 50,
          marginRight: 5,
          paddingHorizontal: 6,
          borderRadius: 25,
          backgroundColor: palette.primary,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
        }}
      >
        <SvgWidget svg={widgetIconSvg('lifebuoy', palette.onPrimary, 15)} style={{ width: 15, height: 15 }} />
        <TextWidget
          text="I'm craving"
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: palette.onPrimary,
            marginLeft: 6,
            adjustsFontSizeToFit: true,
          }}
          maxLines={1}
        />
      </FlexWidget>
      <FlexWidget
        clickAction='OPEN_PICKER'
        style={{
          flex: 1,
          width: 0,
          height: 50,
          marginLeft: 5,
          paddingHorizontal: 6,
          borderRadius: 25,
          borderWidth: 1,
          borderColor: palette.outlineVariant,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
        }}
      >
        <SvgWidget svg={widgetIconSvg('plus', palette.onSurface, 15)} style={{ width: 15, height: 15 }} />
        <TextWidget
          text='I smoked'
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: palette.onSurface,
            marginLeft: 6,
            adjustsFontSizeToFit: true,
          }}
          maxLines={1}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

function Header({ palette }: { palette: WidgetPalette }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
      <FlexWidget style={{ flex: 1 }}>
        <TextWidget
          text='Today'
          style={{ fontSize: 18, fontWeight: '800', color: palette.onSurface }}
        />
      </FlexWidget>
      <FlexWidget
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: palette.primaryContainer,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <SvgWidget svg={widgetIconSvg('leaf', palette.primary, 16)} style={{ width: 16, height: 16 }} />
      </FlexWidget>
    </FlexWidget>
  );
}

export function LargeWidget({
  today,
  dailyTarget,
  streak,
  plant,
  moneySaved,
  currencyCode,
  palette,
  view,
}: LargeWidgetProps) {
  const progress = dailyTarget > 0 ? today / dailyTarget : today > 0 ? 1 : 0;
  const savedLabel = formatMoney(moneySaved, currencyCode, { compact: true });

  if (view.kind === 'picker') {
    return (
      <Card palette={palette}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget
              text="What's your trigger?"
              style={{ fontSize: 16, fontWeight: '800', color: palette.onSurface }}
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
            <SvgWidget svg={widgetIconSvg('close', palette.onPrimaryContainer, 15)} style={{ width: 15, height: 15 }} />
          </FlexWidget>
        </FlexWidget>
        <FlexWidget style={{ flex: 1, height: 0, width: 'match_parent', marginTop: 10 }}>
          <TriggerGrid palette={palette} columns={2} orientation='row' />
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
              style={{ fontSize: 16, fontWeight: '800', color: palette.primary }}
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
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <TextWidget text='Undo' style={{ fontSize: 12, fontWeight: '700', color: palette.onSurface }} />
          </FlexWidget>
        </FlexWidget>
        <RingPanel palette={palette} marginTop={10}>
          <TodayPanel
            today={today}
            dailyTarget={dailyTarget}
            progress={progress}
            plant={plant}
            palette={palette}
          />
          <FlexWidget style={{ flex: 1, marginLeft: 10 }}>
            <TextWidget
              text={streak === 0 ? 'A new streak starts now.' : 'Tomorrow is a fresh chance.'}
              style={{ fontSize: 12, color: palette.onSurfaceVariant }}
              maxLines={2}
              truncate='END'
            />
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
              <SvgWidget svg={widgetIconSvg('fire', palette.primary, 14)} style={{ width: 14, height: 14 }} />
              <TextWidget
                text={`${streak} smoke-free day${streak === 1 ? '' : 's'}`}
                style={{ fontSize: 11, fontWeight: '600', color: palette.onSurface, marginLeft: 4 }}
                maxLines={1}
                truncate='END'
              />
            </FlexWidget>
          </FlexWidget>
        </RingPanel>
        <SmokedFullWidthButton palette={palette} />
        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 14 }}>
          <FirstMetric today={today} streak={streak} plant={plant} palette={palette} />
          <MetricTile icon='wallet-outline' label='Saved today' value={savedLabel} palette={palette} variant='outline' />
        </FlexWidget>
      </Card>
    );
  }

  return (
    <Card palette={palette} center>
      <Header palette={palette} />
      <RingPanel palette={palette} marginTop={12}>
        <TodayPanel
          today={today}
          dailyTarget={dailyTarget}
          progress={progress}
          plant={plant}
          palette={palette}
        />
        <FlexWidget style={{ flex: 1, marginLeft: 10 }}>
          <TextWidget
            text={plant ? goodDaysLabel(plant.goodDays) : 'Your daily rhythm'}
            style={{ fontSize: 14, fontWeight: '700', color: palette.onSurface }}
            maxLines={1}
            truncate='END'
          />
          <TextWidget
            text={
              plant
                ? plant.next
                : today === 0
                  ? 'A fresh day. Take it one choice at a time.'
                  : 'Recorded without judgment.'
            }
            style={{ fontSize: 11, color: palette.onSurfaceVariant, marginTop: 2 }}
            maxLines={2}
            truncate='END'
          />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
            <SvgWidget svg={widgetIconSvg('fire', palette.primary, 14)} style={{ width: 14, height: 14 }} />
            <TextWidget
              text={`${streak} smoke-free day${streak === 1 ? '' : 's'}`}
              style={{ fontSize: 11, fontWeight: '600', color: palette.onSurface, marginLeft: 4 }}
              maxLines={1}
              truncate='END'
            />
          </FlexWidget>
        </FlexWidget>
      </RingPanel>
      <ActionButtons palette={palette} />
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 12 }}>
        <FirstMetric today={today} streak={streak} plant={plant} palette={palette} />
        <MetricTile icon='wallet-outline' label='Saved today' value={savedLabel} palette={palette} variant='outline' />
      </FlexWidget>
    </Card>
  );
}
