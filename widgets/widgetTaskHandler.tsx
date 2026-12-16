import type { WidgetTaskHandler } from 'react-native-android-widget';
import { initializeDatabase } from '@/db';
import { whenMilestoneReminderUpdated } from '@/services/milestoneReminderService';
import { buildWidgetRepresentation } from './representation';
import { loadWidgetSnapshot, whenWidgetsRefreshed } from './requestRefresh';
import { handleWidgetClick } from './widgetActions';
import { LOAD_ERROR_VIEW, type WidgetView } from './views';

export const widgetTaskHandler: WidgetTaskHandler = async (props) => {
  const { widgetInfo, widgetAction, clickAction, clickActionData, renderWidget } = props;

  if (widgetAction === 'WIDGET_DELETED') {
    return;
  }

  // Android can run this without the app's UI ever starting: right after install, or
  // after an update that has pending migrations. Nothing may be written before this.
  let view: WidgetView = { kind: 'default' };
  if (!(await initializeDatabase())) {
    view = LOAD_ERROR_VIEW;
  } else if (widgetAction === 'WIDGET_CLICK') {
    view = await handleWidgetClick(clickAction, clickActionData, widgetInfo.widgetId);
  }

  renderWidget(
    buildWidgetRepresentation(widgetInfo.widgetName, await loadWidgetSnapshot(), view),
  );

  // Android may stop the process once this task ends, so let the other widgets finish.
  await whenWidgetsRefreshed();
  await whenMilestoneReminderUpdated();
};
