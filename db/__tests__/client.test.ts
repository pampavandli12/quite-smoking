import { DATABASE_VERSION } from '../migrations';

const mockState = { userVersion: 0, migration2Runs: 0 };

// Enough of SQLite to catch a migration being applied twice.
const mockDatabase = {
  execAsync: jest.fn(async (sql: string) => {
    if (sql.includes('ALTER TABLE smoking_log ADD COLUMN note') && sql.includes('source')) {
      mockState.migration2Runs += 1;
      if (mockState.migration2Runs > 1) throw new Error('duplicate column name: note');
    }
    const version = /PRAGMA user_version = (\d+)/.exec(sql);
    if (version) mockState.userVersion = Number(version[1]);
  }),
  runAsync: jest.fn(async () => ({ changes: 1, lastInsertRowId: 1 })),
  getFirstAsync: jest.fn(async (sql: string) => {
    if (sql.includes('user_version')) return { userVersion: mockState.userVersion };
    if (sql.includes('sqlite_master')) return { name: 'app_metadata' };
    return { count: 0 };
  }),
  getAllAsync: jest.fn(async () =>
    ['id', 'timestamp', 'note', 'updated_at', 'source'].map((name) => ({ name })),
  ),
  withTransactionAsync: jest.fn(async (task: () => Promise<void>) => task()),
};

jest.mock('expo-sqlite', () => ({ openDatabaseSync: () => mockDatabase }));
jest.mock('drizzle-orm/expo-sqlite', () => ({ drizzle: () => ({}) }));

describe('initializeDatabase', () => {
  let initializeDatabase: () => Promise<boolean>;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    Object.assign(mockState, { userVersion: 1, migration2Runs: 0 });
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    initializeDatabase = require('../client').initializeDatabase;
  });

  afterEach(() => jest.restoreAllMocks());

  it('migrates once when the app and a widget start together', async () => {
    const results = await Promise.all([initializeDatabase(), initializeDatabase()]);

    expect(results).toEqual([true, true]);
    expect(mockState.migration2Runs).toBe(1);
    expect(mockState.userVersion).toBe(DATABASE_VERSION);
  });

  it('can be retried after a failure', async () => {
    mockDatabase.getAllAsync.mockRejectedValueOnce(new Error('disk I/O error'));

    expect(await initializeDatabase()).toBe(false);
    expect(await initializeDatabase()).toBe(true);
  });
});
