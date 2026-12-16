import {
  dbGetAllAsync,
  dbGetFirstAsync,
  dbRunAsync,
  dbTransactionAsync,
} from './client';
import { TIMESTAMP_SECONDS_SQL, VALID_TIMESTAMP_SQL } from './queries';

export type CheckInStatus = 'on_track' | 'had_more';
export type CheckInSource = 'user' | 'upgrade';

export type BaselineRow = {
  createdAt: number | string;
  cigarettesPerDay: number;
  costPerCigaretteCents: number;
};
export type PlanHistoryRow = {
  id: number;
  status: string;
  startedAt: number;
  updatedAt: number;
  baselineCigarettesPerDay: number;
};
export type PlanWeekHistoryRow = {
  planId: number;
  weekIndex: number;
  startsAt: number;
  targetCigarettesPerDay: number;
};
export type MilestoneRow = {
  id: string;
  reachedAt: number;
  celebratedAt: number | null;
};

// Every read here rejects on failure, so a broken read is never shown as "no progress".
export async function readPlantHistory() {
  const [logDays, checkIns, baselines, plans, weeks, rescues, milestones] =
    await Promise.all([
      dbGetAllAsync<{ day: string; count: number }>(
        `SELECT strftime('%Y-%m-%d', ${TIMESTAMP_SECONDS_SQL}, 'unixepoch', 'localtime') AS day,
           COUNT(*) AS count
         FROM smoking_log WHERE ${VALID_TIMESTAMP_SQL} GROUP BY day`,
      ),
      dbGetAllAsync<{ day: string; status: CheckInStatus }>(
        `SELECT day_key AS day, status FROM daily_check_in`,
      ),
      dbGetAllAsync<BaselineRow>(
        `SELECT created_at AS createdAt, cigarettes_per_day AS cigarettesPerDay,
           cost_per_cigarette_cents AS costPerCigaretteCents
         FROM user_smoking_settings ORDER BY created_at, id`,
      ),
      dbGetAllAsync<PlanHistoryRow>(
        `SELECT id, status, started_at AS startedAt, updated_at AS updatedAt,
           baseline_cigarettes_per_day AS baselineCigarettesPerDay
         FROM quit_plan ORDER BY created_at, id`,
      ),
      dbGetAllAsync<PlanWeekHistoryRow>(
        `SELECT plan_id AS planId, week_index AS weekIndex, starts_at AS startsAt,
           target_cigarettes_per_day AS targetCigarettesPerDay
         FROM plan_week ORDER BY plan_id, starts_at`,
      ),
      dbGetFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM craving_session
         WHERE completed_at IS NOT NULL AND outcome IN ('resisted', 'delayed')`,
      ),
      dbGetAllAsync<MilestoneRow>(
        `SELECT id, reached_at AS reachedAt, celebrated_at AS celebratedAt FROM milestone`,
      ),
    ]);
  return {
    logDays,
    checkIns,
    baselines,
    plans,
    weeks,
    rescues: rescues?.count ?? 0,
    milestones,
  };
}

export type PlantHistory = Awaited<ReturnType<typeof readPlantHistory>>;

const INSERT_MILESTONE_SQL = `INSERT INTO milestone (id, reached_at, celebrated_at)
  VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING`;

export function saveCheckIns(answers: { day: string; status: CheckInStatus }[]) {
  const now = Date.now();
  return dbTransactionAsync(async (transaction) => {
    for (const { day, status } of answers) {
      await transaction.runAsync(
        `INSERT INTO daily_check_in (day_key, status, source, created_at)
         VALUES (?, ?, 'user', ?)
         ON CONFLICT(day_key) DO UPDATE SET
           status = excluded.status, source = 'user', created_at = excluded.created_at`,
        [day, status, now],
      );
    }
  });
}

export function insertMilestones(rows: { id: string; reachedAt: number }[]) {
  return dbTransactionAsync(async (transaction) => {
    for (const row of rows) {
      await transaction.runAsync(INSERT_MILESTONE_SQL, [row.id, row.reachedAt, null]);
    }
  });
}

export async function markMilestonesCelebrated(ids: string[]) {
  if (ids.length === 0) return;
  await dbRunAsync(
    `UPDATE milestone SET celebrated_at = ?
     WHERE celebrated_at IS NULL AND id IN (${ids.map(() => '?').join(', ')})`,
    [Date.now(), ...ids],
  );
}

/**
 * One-time setup. Everything lands in one transaction together with `doneKey`, so an
 * interrupted run leaves nothing behind and a second run does nothing.
 */
export function applyPlantSetup(input: {
  doneKey: string;
  creditedDays: string[];
  milestones: { id: string; reachedAt: number }[];
  metadata: Record<string, string>;
}) {
  const now = Date.now();
  return dbTransactionAsync(async (transaction) => {
    const done = await transaction.getFirstAsync(
      `SELECT key FROM app_metadata WHERE key = ?`,
      [input.doneKey],
    );
    if (done) return false;
    for (const day of input.creditedDays) {
      await transaction.runAsync(
        `INSERT INTO daily_check_in (day_key, status, source, created_at)
         VALUES (?, 'on_track', 'upgrade', ?) ON CONFLICT(day_key) DO NOTHING`,
        [day, now],
      );
    }
    for (const row of input.milestones) {
      await transaction.runAsync(INSERT_MILESTONE_SQL, [row.id, row.reachedAt, now]);
    }
    for (const [key, value] of Object.entries(input.metadata)) {
      await transaction.runAsync(
        `INSERT INTO app_metadata (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value, updated_at = excluded.updated_at`,
        [key, value, now],
      );
    }
    return true;
  });
}
