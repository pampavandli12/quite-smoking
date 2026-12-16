import { DatabaseSync } from 'node:sqlite';
import { addDays, dayStart, toDayKey } from '@/utils/dayKey';

// The real client, migrations and SQL run against an in-memory SQLite database.
let mockDatabase: DatabaseSync;
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execAsync: async (sql: string) => mockDatabase.exec(sql),
    runAsync: async (sql: string, params: never[] = []) =>
      mockDatabase.prepare(sql).run(...params),
    getFirstAsync: async (sql: string, params: never[] = []) =>
      mockDatabase.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, params: never[] = []) =>
      mockDatabase.prepare(sql).all(...params),
    withTransactionAsync: async (task: () => Promise<void>) => {
      mockDatabase.exec('BEGIN');
      try {
        await task();
        mockDatabase.exec('COMMIT');
      } catch (error) {
        mockDatabase.exec('ROLLBACK');
        throw error;
      }
    },
  }),
}));
jest.mock('drizzle-orm/expo-sqlite', () => ({ drizzle: () => ({}) }));

const TODAY = toDayKey(Date.now());
const ago = (days: number) => addDays(TODAY, -days);
const noon = (key: string) => dayStart(key) + 12 * 3_600_000;

const OLD_TABLES = [
  'smoking_log',
  'smoking_log_triggers',
  'user_smoking_settings',
  'craving_session',
  'craving_session_strategy',
  'quit_plan',
  'plan_week',
  'user_preferences',
  'notification_preferences',
  'weekly_report',
  'savings_goal',
];
const dump = () =>
  Object.fromEntries(
    OLD_TABLES.map((table) => [
      table,
      {
        rows: mockDatabase.prepare(`SELECT * FROM ${table} ORDER BY id`).all(),
        columns: mockDatabase.prepare(`PRAGMA table_info(${table})`).all(),
      },
    ]),
  );

function modules() {
  return {
    client: require('@/db/client') as typeof import('@/db/client'),
    plant: require('../plantService') as typeof import('../plantService'),
    home: require('../homeSnapshotService') as typeof import('../homeSnapshotService'),
  };
}

/** Builds the database exactly as the version 6 app left it. */
function createVersion6(lastSmoked = 5) {
  const sql = require('@/db/migrations') as typeof import('@/db/migrations');
  mockDatabase.exec(sql.CREATE_TABLES_SQL);
  mockDatabase.exec(sql.MIGRATION_2_SQL);
  mockDatabase.exec(sql.MIGRATION_3_SQL);
  mockDatabase.exec(sql.MIGRATION_4_SQL);
  mockDatabase.exec(sql.MIGRATION_5_SQL);
  mockDatabase.exec(sql.CREATE_INDEXES_SQL);
  mockDatabase.exec('PRAGMA user_version = 6');
  const log = mockDatabase.prepare(
    `INSERT INTO smoking_log (timestamp, note, source) VALUES (?, ?, ?)`,
  );
  log.run(noon(ago(20)), 'old note', 'manual');
  log.run(noon(ago(lastSmoked)), null, 'rescue');
  log.run('not-a-date', null, 'manual');
  mockDatabase.exec(`
    INSERT INTO smoking_log_triggers (log_id, trigger) VALUES (1, 'after meals');
    INSERT INTO user_smoking_settings (cigarettes_per_day, cost_per_cigarette_cents, created_at)
      VALUES (10, 2000, ${noon(ago(20))});
    INSERT INTO craving_session (started_at, completed_at, trigger, intensity_before,
      intensity_after, selected_duration_seconds, outcome, created_at, updated_at)
      VALUES (1, 2, 'stress', 6, 4, 180, 'resisted', 1, 2);
    INSERT INTO craving_session_strategy (session_id, strategy, completed) VALUES (1, 'walk', 1);
    INSERT INTO user_preferences (id, currency_code, locale, haptics_enabled, updated_at)
      VALUES (1, 'INR', 'en-IN', 0, 1);
    INSERT INTO notification_preferences (id, enabled, daily_check_in_time, updated_at)
      VALUES (1, 1, '20:00', 1);
    INSERT INTO app_metadata VALUES ('paywall_last_shown_at', '123', 1);
  `);
}

describe('plant service on a real database', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockDatabase = new DatabaseSync(':memory:');
  });
  afterEach(() => mockDatabase.close());

  it('upgrades version 6 without changing any existing row or column', async () => {
    createVersion6();
    const before = dump();
    const { client, home } = modules();
    expect(await client.initializeDatabase()).toBe(true);
    await home.getHomeSnapshot();

    expect(dump()).toEqual(before);
    expect(mockDatabase.prepare('PRAGMA user_version').get()).toEqual({ user_version: 7 });
    expect(mockDatabase.prepare('PRAGMA integrity_check').get()).toEqual({
      integrity_check: 'ok',
    });
    expect(
      mockDatabase
        .prepare(`SELECT value FROM app_metadata WHERE key = 'paywall_last_shown_at'`)
        .get(),
    ).toEqual({ value: '123' });
  });

  it('credits the streak the app already showed, once, without a flood', async () => {
    createVersion6(5);
    const { client, home } = modules();
    await client.initializeDatabase();
    const first = await home.getHomeSnapshot();

    expect(first.streak).toBe(4);
    // Four streak days, plus two earlier days with logs under the usual amount.
    expect(first.plant?.model.goodDays).toBe(6);
    expect(first.plant?.model.unansweredDays).not.toContain(ago(1));
    expect(first.plant?.showIntro).toBe(true);
    expect(first.plant?.pendingMilestones).toEqual([]);
    expect(first.plant?.stageReachedAt[1]).toBeDefined();

    const tables = ['daily_check_in', 'milestone'];
    const snapshot = () =>
      tables.map((table) => mockDatabase.prepare(`SELECT * FROM ${table}`).all());
    const saved = snapshot();
    const [second, third] = await Promise.all([
      home.getHomeSnapshot(),
      home.getHomeSnapshot(),
    ]);
    expect(snapshot()).toEqual(saved);
    expect(second.plant?.model.goodDays).toBe(6);
    expect(third.streak).toBe(4);
  });

  it('starts a new user at Seed and grows from check-ins', async () => {
    const { client, home, plant } = modules();
    await client.initializeDatabase();
    const empty = await home.getHomeSnapshot();
    expect(empty.plant?.model.stage.name).toBe('Seed');
    expect(empty.plant?.showIntro).toBe(false);

    mockDatabase.exec(
      `INSERT INTO user_smoking_settings (cigarettes_per_day, cost_per_cigarette_cents, created_at)
       VALUES (10, 2000, ${Date.now()})`,
    );
    const configured = await home.getHomeSnapshot();
    expect(configured.plant?.showIntro).toBe(false);
    expect(configured.plant?.model.unansweredDays).toEqual([]);

    expect((await plant.answerCheckIns([{ day: ago(1), status: 'on_track' }])).success).toBe(true);
    const grown = await home.getHomeSnapshot();
    expect(grown.plant?.model.stage.name).toBe('Sprout');
    expect(grown.streak).toBe(1);
    expect(grown.plant?.pendingMilestones.map((row) => row.id)).toContain('stage_1');

    await plant.celebrate(['stage_1']);
    const celebrated = await home.getHomeSnapshot();
    expect(celebrated.plant?.pendingMilestones.map((row) => row.id)).not.toContain('stage_1');
  });

  it('keeps good days after a backdated entry turns a past day into a slip', async () => {
    createVersion6(5);
    const { client, home } = modules();
    await client.initializeDatabase();
    await home.getHomeSnapshot();
    const insert = mockDatabase.prepare(`INSERT INTO smoking_log (timestamp) VALUES (?)`);
    for (let index = 0; index < 15; index += 1) insert.run(noon(ago(2)) + index);

    const after = await home.getHomeSnapshot();
    expect(after.plant?.model.goodDays).toBe(6);
    expect(after.streak).toBe(1);
  });

  it('still returns today’s numbers when the plant cannot be read', async () => {
    createVersion6(0);
    const { client, home } = modules();
    await client.initializeDatabase();
    mockDatabase.exec('DROP TABLE milestone');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const snapshot = await home.getHomeSnapshot();
    expect(snapshot.plant).toBeNull();
    expect(snapshot.today).toBe(1);
    expect(snapshot.dailyTarget).toBe(10);
  });

  it('reads the plant name without running the one-time setup', async () => {
    createVersion6();
    const { client, plant } = modules();
    await client.initializeDatabase();
    const setup = () =>
      mockDatabase
        .prepare("SELECT value FROM app_metadata WHERE key = 'plant_setup_day'")
        .get();

    expect(await plant.getPlantName()).toBeNull();
    expect(setup()).toBeUndefined();
    await plant.savePlantName(' Hope ');
    expect(await plant.getPlantName()).toBe('Hope');
    await plant.savePlantName('');
    expect(await plant.getPlantName()).toBeNull();
    expect(setup()).toBeUndefined();

    mockDatabase.exec('DROP TABLE app_metadata');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await plant.getPlantName()).toBeNull();
  });

  it('leaves the version 6 app able to use a version 7 database', async () => {
    createVersion6();
    const { client } = modules();
    await client.initializeDatabase();
    const sql = require('@/db/migrations') as typeof import('@/db/migrations');
    // What the old build runs on every start.
    mockDatabase.exec(sql.CREATE_TABLES_SQL);
    mockDatabase.exec(sql.MIGRATION_3_SQL + sql.MIGRATION_4_SQL + sql.MIGRATION_5_SQL);
    expect(
      mockDatabase.prepare('SELECT COUNT(*) AS count FROM smoking_log').get(),
    ).toEqual({ count: 3 });
  });
});
