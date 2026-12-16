import { AppState } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { deleteSmokingLog, initializeDatabase, logSmokingEvent } from '@/db';
import { emitDataChange } from '@/services/dataEvents';
import { getHomeSnapshot } from '@/services/homeSnapshotService';
import { ALL_WIDGET_NAMES, WIDGET_NAMES } from '../constants';
import { QuickCravingWidget } from '../QuickCravingWidget';
import { buildWidgetRepresentation } from '../representation';
import { whenWidgetsRefreshed } from '../requestRefresh';
import { widgetTaskHandler } from '../widgetTaskHandler';

jest.mock('react-native-android-widget', () => ({
  requestWidgetUpdate: jest.fn(),
  FlexWidget: 'FlexWidget',
  OverlapWidget: 'OverlapWidget',
  SvgWidget: 'SvgWidget',
  TextWidget: 'TextWidget',
}));
jest.mock('@/db', () => ({
  initializeDatabase: jest.fn(),
  logSmokingEvent: jest.fn(),
  deleteSmokingLog: jest.fn(),
}));
jest.mock('@/services/homeSnapshotService', () => ({ getHomeSnapshot: jest.fn() }));
jest.mock('@/services/milestoneReminderService', () => ({
  whenMilestoneReminderUpdated: jest.fn().mockResolvedValue(undefined),
}));

// Registered once, when the module loads.
const mockAddListener = AppState.addEventListener as jest.Mock;
const changeAppState = mockAddListener.mock.calls.at(-1)?.[1] as (state: string) => void;

const initialize = initializeDatabase as jest.Mock;
const log = logSmokingEvent as jest.Mock;
const undo = deleteSmokingLog as jest.Mock;
const snapshot = getHomeSnapshot as jest.Mock;
const requestUpdate = requestWidgetUpdate as jest.Mock;

type Drawn = { light: { props: Record<string, any> } };

const snapshotWith = (today: number) => ({
  today,
  dailyTarget: 5,
  streak: 0,
  moneySaved: 0,
  currencyCode: 'USD',
  plant: null,
});

// Runs the task the way Android does and returns what the tapped widget (id 7) shows.
async function runTask(
  widgetAction: string,
  clickAction?: string,
  clickActionData?: Record<string, unknown>,
) {
  const renderWidget = jest.fn();
  await widgetTaskHandler({
    widgetInfo: { widgetName: WIDGET_NAMES.medium, widgetId: 7 },
    widgetAction,
    clickAction,
    clickActionData,
    renderWidget,
  } as never);
  return (renderWidget.mock.calls.at(-1)?.[0] as Drawn | undefined)?.light.props;
}

const tapTrigger = () =>
  runTask('WIDGET_CLICK', 'LOG_TRIGGER', { trigger: 'stress', triggerLabel: 'Stress' });

// What the latest refresh draws for a placed medium widget.
function refreshed(widgetId: number) {
  const request = requestUpdate.mock.calls
    .map(([options]) => options)
    .filter((options) => options.widgetName === WIDGET_NAMES.medium)
    .at(-1);
  return (request.renderWidget({ widgetId }) as Drawn).light.props;
}

describe('widgets', () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    initialize.mockResolvedValue(true);
    log.mockResolvedValue({ success: true, logId: 42 });
    undo.mockResolvedValue({ success: true });
    snapshot.mockResolvedValue(snapshotWith(1));
  });

  afterEach(() => consoleError.mockRestore());

  it('keeps the confirmation on the tapped widget and updates the others', async () => {
    const shown = await tapTrigger();
    const confirmation = { kind: 'confirmation', triggerLabel: 'Stress', logId: 42 };

    expect(shown).toMatchObject({ today: 1, view: confirmation });
    expect(refreshed(7)).toMatchObject({ today: 1, view: confirmation });
    expect(refreshed(8)).toMatchObject({ today: 1, view: { kind: 'default' } });
  });

  it('refreshes every widget size before the background task ends', async () => {
    await tapTrigger();

    expect(requestUpdate.mock.calls.map(([options]) => options.widgetName)).toEqual(
      ALL_WIDGET_NAMES,
    );
  });

  it('returns the tapped widget to the default view after Undo', async () => {
    await tapTrigger();
    const shown = await runTask('WIDGET_CLICK', 'UNDO_LOG', { logId: 42 });

    expect(undo).toHaveBeenCalledWith(42);
    expect(shown).toMatchObject({ view: { kind: 'default' } });
    expect(refreshed(7)).toMatchObject({ view: { kind: 'default' } });
  });

  it('drops an old confirmation when a later change comes from the app', async () => {
    await tapTrigger();
    emitDataChange('preferences');
    await whenWidgetsRefreshed();

    expect(refreshed(7)).toMatchObject({ view: { kind: 'default' } });
  });

  it('prepares the database before saving', async () => {
    const order: string[] = [];
    initialize.mockImplementation(async () => {
      order.push('initialize');
      return true;
    });
    log.mockImplementation(async () => {
      order.push('log');
      return { success: true, logId: 1 };
    });
    await tapTrigger();

    expect(order.slice(0, 2)).toEqual(['initialize', 'log']);
  });

  it('does not save and shows an error when the database is unavailable', async () => {
    initialize.mockResolvedValue(false);
    const shown = await tapTrigger();

    expect(log).not.toHaveBeenCalled();
    expect(shown?.view).toMatchObject({ kind: 'error', retryAction: 'REFRESH' });
  });

  it('reports a failed save and retries the same trigger', async () => {
    log.mockResolvedValue({ success: false, error: new Error('database is locked') });
    const shown = await tapTrigger();

    expect(requestUpdate).not.toHaveBeenCalled();
    expect(shown?.view).toMatchObject({
      kind: 'error',
      title: 'Not recorded',
      retryAction: 'LOG_TRIGGER',
      retryData: { trigger: 'stress', triggerLabel: 'Stress' },
    });

    log.mockResolvedValue({ success: true, logId: 43 });
    const retried = await runTask(
      'WIDGET_CLICK',
      shown?.view.retryAction,
      shown?.view.retryData,
    );
    expect(log).toHaveBeenLastCalledWith(['stress']);
    expect(retried?.view).toMatchObject({ kind: 'confirmation', logId: 43 });
  });

  it('reports a failed Undo', async () => {
    undo.mockResolvedValue({ success: false, error: new Error('database is locked') });
    const shown = await runTask('WIDGET_CLICK', 'UNDO_LOG', { logId: 42 });

    expect(shown?.view).toMatchObject({ kind: 'error', retryData: { logId: 42 } });
  });

  it('shows an error instead of a count when the numbers cannot be read', async () => {
    snapshot.mockRejectedValue(new Error('disk I/O error'));
    const shown = await runTask('WIDGET_UPDATE');

    expect(shown?.view).toMatchObject({ kind: 'error' });
    expect(shown).not.toHaveProperty('today');
  });

  it('draws the plant, or the old layout when the plant cannot be read', async () => {
    expect((await runTask('WIDGET_UPDATE'))?.plant).toBeNull();

    snapshot.mockResolvedValue({
      ...snapshotWith(1),
      hasPlan: true,
      plant: {
        model: {
          stage: { id: 2 },
          state: 'healthy',
          goodDays: 4,
          goodDaysToNext: 3,
          nextStage: { name: 'Young plant' },
        },
      },
    });
    expect((await runTask('WIDGET_UPDATE'))?.plant).toEqual({
      stage: 2,
      thirsty: false,
      goodDays: 4,
      target: 5,
      next: '3 more to Young plant',
    });
  });

  it('keeps the craving shortcut usable when the numbers cannot be read', () => {
    const drawn = buildWidgetRepresentation(WIDGET_NAMES.craving, null, {
      kind: 'default',
    }) as { light: { type: unknown } };
    expect(drawn.light.type).toBe(QuickCravingWidget);
  });

  it('redraws when the user leaves the app, such as on a new day', async () => {
    changeAppState('active');
    await whenWidgetsRefreshed();
    expect(requestUpdate).not.toHaveBeenCalled();

    snapshot.mockResolvedValue(snapshotWith(0));
    changeAppState('background');
    await whenWidgetsRefreshed();
    expect(refreshed(7).today).toBe(0);
  });

  it('never draws an older count over a newer one', async () => {
    let finishFirst: (value: unknown) => void = () => undefined;
    snapshot
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce(snapshotWith(2));

    emitDataChange('history');
    emitDataChange('history');
    await new Promise((resolve) => setImmediate(resolve));
    finishFirst(snapshotWith(1));
    await whenWidgetsRefreshed();

    expect(refreshed(7).today).toBe(2);
  });
});
