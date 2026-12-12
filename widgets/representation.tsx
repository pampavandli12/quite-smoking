'use no memo';

import type { WidgetRepresentation } from 'react-native-android-widget';
import type { HomeSnapshot } from '@/services/homeSnapshotService';
import { WIDGET_NAMES } from './constants';
import { ErrorWidget } from './ErrorWidget';
import { LargeWidget } from './LargeWidget';
import { MediumWidget } from './MediumWidget';
import { SmallWidget } from './SmallWidget';
import { darkPalette, lightPalette } from './theme';
import { LOAD_ERROR_VIEW, type WidgetView } from './views';

export function buildWidgetRepresentation(
  widgetName: string,
  // null: the numbers could not be read.
  snapshot: HomeSnapshot | null,
  view: WidgetView,
): WidgetRepresentation {
  // Never draw a failed read as a zero count.
  if (view.kind === 'error' || !snapshot) {
    const shown = view.kind === 'error' ? view : LOAD_ERROR_VIEW;
    return {
      light: <ErrorWidget palette={lightPalette} view={shown} />,
      dark: <ErrorWidget palette={darkPalette} view={shown} />,
    };
  }

  if (widgetName === WIDGET_NAMES.medium) {
    return {
      light: (
        <MediumWidget
          today={snapshot.today}
          dailyTarget={snapshot.dailyTarget}
          streak={snapshot.streak}
          palette={lightPalette}
          view={view}
        />
      ),
      dark: (
        <MediumWidget
          today={snapshot.today}
          dailyTarget={snapshot.dailyTarget}
          streak={snapshot.streak}
          palette={darkPalette}
          view={view}
        />
      ),
    };
  }

  if (widgetName === WIDGET_NAMES.large) {
    return {
      light: (
        <LargeWidget
          today={snapshot.today}
          dailyTarget={snapshot.dailyTarget}
          streak={snapshot.streak}
          moneySaved={snapshot.moneySaved}
          currencyCode={snapshot.currencyCode}
          palette={lightPalette}
          view={view}
        />
      ),
      dark: (
        <LargeWidget
          today={snapshot.today}
          dailyTarget={snapshot.dailyTarget}
          streak={snapshot.streak}
          moneySaved={snapshot.moneySaved}
          currencyCode={snapshot.currencyCode}
          palette={darkPalette}
          view={view}
        />
      ),
    };
  }

  // Small widget: read-only, no view state machine.
  return {
    light: (
      <SmallWidget
        today={snapshot.today}
        dailyTarget={snapshot.dailyTarget}
        streak={snapshot.streak}
        palette={lightPalette}
      />
    ),
    dark: (
      <SmallWidget
        today={snapshot.today}
        dailyTarget={snapshot.dailyTarget}
        streak={snapshot.streak}
        palette={darkPalette}
      />
    ),
  };
}
