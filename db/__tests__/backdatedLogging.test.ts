// Regression tests for backdated logging: runs the real queries against an
// in-memory SQLite database (node:sqlite) behind the db/client wrappers.
import { DatabaseSync } from 'node:sqlite';
import {
  CREATE_INDEXES_SQL,
  CREATE_TABLES_SQL,
  ENSURE_PRODUCT_TABLES_SQL,
} from '../migrations';

let mockDatabase: DatabaseSync;

jest.mock('@/db/client', () => {
  const params = (values: unknown[] = []) => values as never[];
  const api = {
    getAllAsync: async (source: string, values?: unknown[]) =>
      mockDatabase.prepare(source).all(...params(values)),
    getFirstAsync: async (source: string, values?: unknown[]) =>
      mockDatabase.prepare(source).get(...params(values)) ?? null,
    runAsync: async (source: string, values?: unknown[]) =>
      mockDatabase.prepare(source).run(...params(values)),
  };
  return {
    dbGetAllAsync: api.getAllAsync,
    dbGetFirstAsync: api.getFirstAsync,
    dbRunAsync: api.runAsync,
    dbExecAsync: async (source: string) => mockDatabase.exec(source),
    dbTransactionAsync: async (
      operation: (transaction: typeof api) => Promise<unknown>,
    ) => {
      mockDatabase.exec('BEGIN');
      try {
        const result = await operation(api);
        mockDatabase.exec('COMMIT');
        return result;
      } catch (error) {
        mockDatabase.exec('ROLLBACK');
        throw error;
      }
    },
  };
});
jest.mock('@/services/dataEvents', () => ({ emitDataChange: jest.fn() }));

// Imported after the mocks so they bind to the in-memory database.
const queries = jest.requireActual('../queries') as typeof import('../queries');
const history = jest.requireActual(
  '@/services/historyService',
) as typeof import('@/services/historyService');

const NOW = new Date(2026, 11, 19, 14, 30, 0, 0); // Sat 19 Dec 2026, 2:30 PM
const at = (day: number, hours: number, minutes = 0) =>
  new Date(2026, 11, day, hours, minutes).getTime();
const storedLogs = () =>
  mockDatabase
    .prepare('SELECT id, timestamp, typeof(timestamp) AS type FROM smoking_log ORDER BY id')
    .all() as { id: number; timestamp: number; type: string }[];

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  mockDatabase = new DatabaseSync(':memory:');
  mockDatabase.exec(CREATE_TABLES_SQL);
  mockDatabase.exec(ENSURE_PRODUCT_TABLES_SQL);
  mockDatabase.exec(`
    ALTER TABLE smoking_log ADD COLUMN note TEXT;
    ALTER TABLE smoking_log ADD COLUMN updated_at INTEGER;
    ALTER TABLE smoking_log ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';
  `);
  mockDatabase.exec(CREATE_INDEXES_SQL);
});

afterEach(() => {
  mockDatabase.close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('logSmokingEvent', () => {
  it('still stamps the current time when no timestamp is given (widget path)', async () => {
    const result = await queries.logSmokingEvent(['coffee']);

    expect(result.success).toBe(true);
    expect(storedLogs()).toEqual([
      { id: 1, timestamp: NOW.getTime(), type: 'integer' },
    ]);
    expect(await queries.getSmokingLogsWithTriggers()).toEqual([
      expect.objectContaining({ id: 1, triggers: ['coffee'] }),
    ]);
  });

  it('stores a backdated timestamp as an epoch number with its triggers', async () => {
    const yesterday = at(18, 21, 40);
    const result = await queries.logSmokingEvent(['stress'], { timestamp: yesterday });

    expect(result).toEqual({ success: true, logId: 1 });
    expect(storedLogs()).toEqual([{ id: 1, timestamp: yesterday, type: 'integer' }]);
    const [log] = await queries.getSmokingLogsWithTriggers();
    expect(log.triggers).toEqual(['stress']);
  });

  it('clamps a future timestamp to now', async () => {
    await queries.logSmokingEvent([], { timestamp: NOW.getTime() + 3_600_000 });
    expect(storedLogs()[0].timestamp).toBe(NOW.getTime());
  });

  it('rejects an invalid timestamp without writing anything', async () => {
    const result = await queries.logSmokingEvent(['habit'], {
      timestamp: new Date(1999, 11, 31).getTime(),
    });

    expect(result.success).toBe(false);
    expect(storedLogs()).toEqual([]);
    expect(mockDatabase.prepare('SELECT COUNT(*) AS count FROM smoking_log_triggers').get())
      .toEqual({ count: 0 });
  });
});

describe('screens reading backdated logs', () => {
  it('counts a log for yesterday on yesterday, not today', async () => {
    await queries.logSmokingEvent([], { timestamp: at(18, 21, 40) });

    expect(await queries.getTodayStats()).toBe(0);
    expect(await queries.getYesterdayStats()).toBe(1);
    expect(await queries.getTodayLogs()).toEqual([]);
  });

  it('lists an earlier-today log in time order after a later one was logged', async () => {
    const now = await queries.logSmokingEvent([]);
    const morning = await queries.logSmokingEvent([], { timestamp: at(19, 8, 15) });

    const logs = await queries.getTodayLogs();
    expect(logs.map((log) => log.id)).toEqual([
      morning.success && morning.logId,
      now.success && now.logId,
    ]);
    expect(await queries.getTodayStats()).toBe(2);
  });

  it('places the log on its own day in the weekly breakdown', async () => {
    await queries.logSmokingEvent([], { timestamp: at(16, 10) }); // Wednesday
    await queries.logSmokingEvent([]); // Saturday (today)

    expect(await queries.getWeeklyBreakdown()).toEqual([0, 0, 0, 1, 0, 0, 1]);
    expect(await queries.getWeekStats()).toBe(2);
  });

  it('updates the smoke-free streak from the backdated day', async () => {
    await queries.logSmokingEvent([], { timestamp: at(15, 9) });
    expect(await queries.getNonSmokingStreak()).toBe(3); // 16th–18th clean

    await queries.logSmokingEvent([], { timestamp: at(17, 22) });
    expect(await queries.getNonSmokingStreak()).toBe(1); // only the 18th is clean
  });

  it('sorts backdated logs by time in History, newest first', async () => {
    await queries.logSmokingEvent(['coffee']);
    await queries.logSmokingEvent(['stress'], { timestamp: at(10, 7) });
    await queries.logSmokingEvent([], { timestamp: at(18, 23) });

    const items = await history.listHistory();
    expect(items.map((item) => item.timestamp)).toEqual([
      NOW.getTime(),
      at(18, 23),
      at(10, 7),
    ]);
    expect(items[2].triggers).toEqual(['stress']);
  });

  it('undo removes a backdated log and its triggers', async () => {
    const result = await queries.logSmokingEvent(['alcohol'], { timestamp: at(18, 20) });
    if (!result.success) throw new Error('log failed');

    expect(await queries.deleteSmokingLog(result.logId)).toEqual({ success: true });
    expect(storedLogs()).toEqual([]);
    expect(await queries.getYesterdayStats()).toBe(0);
  });
});
