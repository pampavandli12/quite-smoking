import { AppState } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { initializeDatabase } from '@/db';
import { subscribeToDataChanges } from '@/services/dataEvents';
import { getHomeSnapshot, type HomeSnapshot } from '@/services/homeSnapshotService';
import { ALL_WIDGET_NAMES } from './constants';
import { buildWidgetRepresentation } from './representation';
import { getClickedWidget, type ClickedWidget } from './widgetActions';

// Resolves to null when the numbers cannot be read, which draws the error view.
export async function loadWidgetSnapshot(): Promise<HomeSnapshot | null> {
  try {
    return (await initializeDatabase()) ? await getHomeSnapshot() : null;
  } catch (error) {
    console.error('Error loading widget data:', error);
    return null;
  }
}

async function refreshAllWidgets(clicked: ClickedWidget | null) {
  const snapshot = await loadWidgetSnapshot();
  await Promise.all(
    ALL_WIDGET_NAMES.map((widgetName) =>
      requestWidgetUpdate({
        widgetName,
        renderWidget: ({ widgetId }) =>
          buildWidgetRepresentation(
            widgetName,
            snapshot,
            clicked?.widgetId === widgetId ? clicked.view : { kind: 'default' },
          ),
      }),
    ),
  );
}

// One at a time, so an older count can never be drawn over a newer one.
let refreshQueue = Promise.resolve();

export function whenWidgetsRefreshed() {
  return refreshQueue;
}

function queueRefresh(clicked: ClickedWidget | null) {
  refreshQueue = refreshQueue
    .then(() => refreshAllWidgets(clicked))
    .catch((error) => console.error('Error refreshing widgets:', error));
}

// Any mutation should push a fresh render to every placed widget immediately, rather
// than waiting for Android's ~30 minute periodic update. index.js loads this module (via
// the task handler), so it also works when Android starts only the widget task.
// getClickedWidget() must be read here: it is only set while the change is being emitted.
subscribeToDataChanges(() => queueRefresh(getClickedWidget()));

// Leaving the app reveals the widgets. Nothing is emitted when only the day has changed,
// so redraw here too or they could disagree with what the app just showed.
AppState.addEventListener('change', (state) => {
  if (state === 'background') queueRefresh(null);
});
