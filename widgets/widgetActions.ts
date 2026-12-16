import { deleteSmokingLog, logSmokingEvent } from '@/db';
import { emitDataChange } from '@/services/dataEvents';
import type { WidgetView } from './views';

export type ClickedWidget = { widgetId: number; view: WidgetView };

// Set only while a click's own data change is being emitted (listeners run synchronously).
let clickedWidget: ClickedWidget | null = null;

export function getClickedWidget(): ClickedWidget | null {
  return clickedWidget;
}

// The change refreshes every placed widget. Expose the tapped widget's next view so
// that refresh redraws it as-is instead of replacing "Logged / Undo" with the default.
function emitHistoryChange(widgetId: number | undefined, view: WidgetView) {
  clickedWidget = widgetId === undefined ? null : { widgetId, view };
  try {
    emitDataChange('history');
  } finally {
    clickedWidget = null;
  }
}

// Shared by the real widget task handler and the in-app widget-preview screen,
// so both exercise identical click-handling logic and never drift apart.
export async function handleWidgetClick(
  clickAction: string | undefined,
  clickActionData: Record<string, unknown> | undefined,
  // Omitted by the preview screen, which has no placed widget.
  widgetId?: number,
): Promise<WidgetView> {
  switch (clickAction) {
    case 'OPEN_PICKER':
      return { kind: 'picker' };
    case 'DISMISS_PICKER':
      return { kind: 'default' };
    case 'LOG_TRIGGER': {
      const trigger = typeof clickActionData?.trigger === 'string' ? clickActionData.trigger : '';
      const triggerLabel =
        typeof clickActionData?.triggerLabel === 'string' ? clickActionData.triggerLabel : '';
      const result = await logSmokingEvent(trigger ? [trigger] : []);
      if (result.success) {
        const view: WidgetView = { kind: 'confirmation', triggerLabel, logId: result.logId };
        emitHistoryChange(widgetId, view);
        return view;
      }
      return {
        kind: 'error',
        title: 'Not recorded',
        message: 'Your entry was not saved.',
        retryAction: 'LOG_TRIGGER',
        retryData: { trigger, triggerLabel },
      };
    }
    case 'UNDO_LOG': {
      const logId = typeof clickActionData?.logId === 'number' ? clickActionData.logId : undefined;
      if (typeof logId === 'number') {
        const result = await deleteSmokingLog(logId);
        if (!result.success) {
          return {
            kind: 'error',
            title: 'Not undone',
            message: 'Your entry is still recorded.',
            retryAction: 'UNDO_LOG',
            retryData: { logId },
          };
        }
        emitHistoryChange(widgetId, { kind: 'default' });
      }
      return { kind: 'default' };
    }
    default:
      return { kind: 'default' };
  }
}
