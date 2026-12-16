'use no memo';

import type { WidgetRepresentation } from 'react-native-android-widget';
import type { HomeSnapshot } from '@/services/homeSnapshotService';
import { WIDGET_NAMES } from './constants';
import { ErrorWidget } from './ErrorWidget';
import { LargeWidget } from './LargeWidget';
import { MediumWidget } from './MediumWidget';
import { toWidgetPlant } from './PlantPanel';
import { QuickCravingWidget } from './QuickCravingWidget';
import { SmallWidget } from './SmallWidget';
import { darkPalette, lightPalette, type WidgetPalette } from './theme';
import { LOAD_ERROR_VIEW, type WidgetView } from './views';

export function buildWidgetRepresentation(
  widgetName: string,
  // null: the numbers could not be read.
  snapshot: HomeSnapshot | null,
  view: WidgetView,
): WidgetRepresentation {
  const both = (draw: (palette: WidgetPalette) => React.JSX.Element) => ({
    light: draw(lightPalette),
    dark: draw(darkPalette),
  });

  if (widgetName === WIDGET_NAMES.craving) {
    return both((palette) => <QuickCravingWidget palette={palette} />);
  }

  // Never draw a failed read as a zero count.
  if (view.kind === 'error' || !snapshot) {
    const shown = view.kind === 'error' ? view : LOAD_ERROR_VIEW;
    return both((palette) => <ErrorWidget palette={palette} view={shown} />);
  }

  const { today, dailyTarget, streak, moneySaved, currencyCode } = snapshot;
  const shared = { today, dailyTarget, streak, plant: toWidgetPlant(snapshot) };

  if (widgetName === WIDGET_NAMES.medium) {
    return both((palette) => <MediumWidget {...shared} palette={palette} view={view} />);
  }

  if (widgetName === WIDGET_NAMES.large) {
    return both((palette) => (
      <LargeWidget
        {...shared}
        moneySaved={moneySaved}
        currencyCode={currencyCode}
        palette={palette}
        view={view}
      />
    ));
  }

  // Small widget: read-only, no view state machine.
  return both((palette) => <SmallWidget {...shared} palette={palette} />);
}
