'use no memo';

import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { widgetIconSvg, type WidgetIconName } from './icons';
import type { WidgetPalette } from './theme';

export type TriggerOption = {
  label: string;
  value: string;
  icon: WidgetIconName;
};

// Same 8 triggers as components/TriggerBottomSheet.tsx's in-app picker.
export const TRIGGER_OPTIONS: TriggerOption[] = [
  { label: 'Stress', value: 'stress', icon: 'lightning-bolt' },
  { label: 'Coffee', value: 'coffee', icon: 'coffee' },
  { label: 'Boredom', value: 'boredom', icon: 'clock-outline' },
  { label: 'After Meals', value: 'after meals', icon: 'silverware-fork-knife' },
  { label: 'Social', value: 'social situations', icon: 'account-group-outline' },
  { label: 'Anxiety', value: 'anxiety', icon: 'alert-circle-outline' },
  { label: 'Alcohol', value: 'alcohol', icon: 'water-outline' },
  { label: 'Habit', value: 'habit', icon: 'repeat' },
];

const GRID_GAP = 6;

function TriggerTile({
  option,
  palette,
  orientation,
}: {
  option: TriggerOption;
  palette: WidgetPalette;
  orientation: 'row' | 'column';
}) {
  const isRow = orientation === 'row';
  const badgeSize = isRow ? 28 : 24;
  return (
    <FlexWidget
      clickAction='LOG_TRIGGER'
      clickActionData={{ trigger: option.value, triggerLabel: option.label }}
      style={{
        flex: 1,
        // This library maps `flex` straight to Android layout_weight without
        // forcing width to 0dp first, so a weighted child still measures at
        // its own content's natural width before weight adds any leftover -
        // tiles with longer labels end up visibly wider than short ones.
        // Explicit width:0 is what makes equal-weight siblings split evenly.
        width: 0,
        height: 'match_parent',
        paddingHorizontal: isRow ? 6 : 2,
        borderRadius: 16,
        backgroundColor: palette.primaryContainer,
        flexDirection: isRow ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isRow ? 'flex-start' : 'center',
      }}
    >
      <FlexWidget
        style={{
          width: badgeSize,
          height: badgeSize,
          borderRadius: 999,
          backgroundColor: palette.cardSurface,
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: isRow ? 6 : 0,
          marginBottom: isRow ? 0 : 2,
        }}
      >
        <SvgWidget
          svg={widgetIconSvg(option.icon, palette.primary, isRow ? 15 : 14)}
          style={{ width: isRow ? 15 : 14, height: isRow ? 15 : 14 }}
        />
      </FlexWidget>
      <FlexWidget style={isRow ? { flex: 1, width: 0 } : { width: 'match_parent', alignItems: 'center' }}>
        <TextWidget
          text={option.label}
          style={{
            fontSize: isRow ? 12 : 9,
            fontWeight: isRow ? '600' : '500',
            color: palette.onSurface,
            textAlign: isRow ? 'left' : 'center',
            // Maps to Android's native auto-size text (setAutoSizeTextType-
            // UniformWithConfiguration), which actually measures the tile's
            // real width and shrinks the font until the label fits on one
            // line - a guessed fixed fontSize kept being wrong for whichever
            // label happened to be widest; this is no longer a guess.
            adjustsFontSizeToFit: true,
          }}
          // Single line only: a 2-line allowance looked worse, not better -
          // single-word labels like "Boredom" have no space to break at, so
          // they wrapped mid-word ("Boredo"/"m") instead of fitting on one
          // line, and it made tile text heights inconsistent across the grid.
          // truncate is just a safety fallback for a future longer label.
          maxLines={1}
          truncate='END'
        />
      </FlexWidget>
    </FlexWidget>
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

function SkipTile({ palette }: { palette: WidgetPalette }) {
  return (
    <FlexWidget
      clickAction='LOG_TRIGGER'
      clickActionData={{ trigger: '', triggerLabel: '' }}
      style={{
        height: 32,
        width: 'match_parent',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: palette.outlineVariant,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text='Skip - no specific trigger'
        style={{ fontSize: 11, color: palette.onSurfaceVariant }}
        maxLines={1}
      />
    </FlexWidget>
  );
}

// Fills whatever space the caller gives it: launchers decide a widget's real
// height, so fixed tile heights either clip the Skip button or leave dead space.
// The caller must wrap this in a container with a definite width and height.
export function TriggerGrid({
  palette,
  columns = 4,
  showSkip = true,
  orientation = 'column',
}: {
  palette: WidgetPalette;
  columns?: number;
  showSkip?: boolean;
  // 'row': icon badge beside the label (large widget's roomier tiles).
  // 'column': icon badge above the label (medium widget's compact tiles).
  orientation?: 'row' | 'column';
}) {
  const rows = chunk(TRIGGER_OPTIONS, columns);
  const rowNodes = rows.map((row, rowIndex) => (
    <FlexWidget
      key={rowIndex}
      // height: 0 + flex splits the height evenly, same as width: 0 on the tiles.
      style={{ flex: 1, height: 0, width: 'match_parent', flexDirection: 'row', flexGap: GRID_GAP }}
    >
      {row.map((option) => (
        <TriggerTile
          key={option.value}
          option={option}
          palette={palette}
          orientation={orientation}
        />
      ))}
    </FlexWidget>
  ));
  const skipNode = showSkip ? <SkipTile key='skip' palette={palette} /> : null;

  return (
    <FlexWidget
      style={{
        flexDirection: 'column',
        width: 'match_parent',
        height: 'match_parent',
        flexGap: GRID_GAP,
      }}
    >
      {rowNodes}
      {skipNode}
    </FlexWidget>
  );
}
