import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';
import {
  applyPlantSetup,
  insertMilestones,
  markMilestonesCelebrated,
  readPlantHistory,
  saveCheckIns,
  type CheckInStatus,
  type PlantHistory,
} from '@/db/plantQueries';
import { emitDataChange } from '@/services/dataEvents';
import type { MutationResult } from '@/services/types';
import type { CurrencyCode } from '@/utils/currency';
import { addDays, toDayKey } from '@/utils/dayKey';
import { detectMilestones, type ReachedMilestone } from '@/utils/milestones';
import {
  computePlant,
  resolveSmokeFreeStreak,
  type PlantModel,
} from '@/utils/plant';

const KEYS = {
  setupDay: 'plant_setup_day',
  bestGoodDays: 'plant_best_good_days',
  name: 'plant_name',
  namePrompt: 'plant_name_prompt',
  intro: 'plant_intro',
  skippedThrough: 'plant_skipped_through',
  celebrations: 'celebrations_enabled',
  confetti: 'confetti_enabled',
} as const;

export const PLANT_NAME_MAX_LENGTH = 20;

export type PlantSnapshot = {
  model: PlantModel;
  name: string | null;
  /** Existing users see "Meet your plant" once after the update. */
  showIntro: boolean;
  showNamePrompt: boolean;
  smokeFreeStreak: number;
  stageReachedAt: Record<number, number>;
  pendingMilestones: ReachedMilestone[];
  celebrationsEnabled: boolean;
  confettiEnabled: boolean;
};

type Metadata = Partial<Record<(typeof KEYS)[keyof typeof KEYS], string>>;

function compute(history: PlantHistory, metadata: Metadata, now: number) {
  const best = Number(metadata[KEYS.bestGoodDays]);
  return computePlant({
    ...history,
    today: toDayKey(now),
    now,
    bestGoodDays: Number.isFinite(best) ? best : 0,
    setupDay: metadata[KEYS.setupDay] ?? null,
    skippedThrough: metadata[KEYS.skippedThrough] ?? null,
  });
}

/**
 * Runs once, the first time this version sees a configured user. The streak the app
 * already showed becomes good days, so the update never makes anyone start over, and
 * milestones already behind them are recorded as celebrated.
 */
async function setUpPlant(
  history: PlantHistory,
  loggedStreak: number,
  currency: CurrencyCode,
  now: number,
) {
  const today = toDayKey(now);
  const creditedDays = Array.from({ length: loggedStreak }, (_, index) =>
    addDays(today, -(index + 1)),
  );
  const answered = new Set(history.checkIns.map((row) => row.day));
  const credited: PlantHistory = {
    ...history,
    checkIns: [
      ...history.checkIns,
      ...creditedDays
        .filter((day) => !answered.has(day))
        .map((day) => ({ day, status: 'on_track' as const })),
    ],
  };
  const model = compute(credited, { [KEYS.setupDay]: today }, now);
  const isExistingUser = model.days.length > 0;

  await applyPlantSetup({
    doneKey: KEYS.setupDay,
    creditedDays,
    milestones: detectMilestones({
      model,
      weeks: credited.weeks,
      currency,
      known: new Set(),
      today,
      now,
    }),
    metadata: {
      [KEYS.setupDay]: today,
      [KEYS.intro]: isExistingUser ? 'pending' : 'done',
      [KEYS.bestGoodDays]: String(model.goodDays),
    },
  });
}

async function load(
  loggedStreak: number,
  currency: CurrencyCode,
): Promise<PlantSnapshot> {
  const now = Date.now();
  const keys = Object.values(KEYS);
  let [history, metadata] = await Promise.all([
    readPlantHistory(),
    getMetadataValues(keys),
  ]);

  // A brand-new user has nothing to set up until their baseline is saved.
  const configured = history.baselines.length > 0 || history.logDays.length > 0;
  if (metadata[KEYS.setupDay] == null && configured) {
    await setUpPlant(history, loggedStreak, currency, now);
    [history, metadata] = await Promise.all([
      readPlantHistory(),
      getMetadataValues(keys),
    ]);
  }

  const today = toDayKey(now);
  const model = compute(history, metadata, now);
  if (model.goodDays > (Number(metadata[KEYS.bestGoodDays]) || 0)) {
    await setMetadataValues({ [KEYS.bestGoodDays]: String(model.goodDays) });
  }

  let milestones = history.milestones;
  if (configured) {
    const found = detectMilestones({
      model,
      weeks: history.weeks,
      currency,
      known: new Set(milestones.map((row) => row.id)),
      today,
      now,
    });
    if (found.length > 0) {
      await insertMilestones(found);
      milestones = [
        ...milestones,
        ...found.map((row) => ({ ...row, celebratedAt: null })),
      ];
    }
  }

  const stageReachedAt: Record<number, number> = {};
  for (const row of milestones) {
    if (row.id.startsWith('stage_')) {
      stageReachedAt[Number(row.id.slice('stage_'.length))] = row.reachedAt;
    }
  }

  return {
    model,
    name: metadata[KEYS.name] || null,
    showIntro: metadata[KEYS.intro] === 'pending',
    showNamePrompt: !metadata[KEYS.name] && metadata[KEYS.namePrompt] !== 'done',
    smokeFreeStreak: resolveSmokeFreeStreak({
      loggedStreak,
      hasLogs: history.logDays.length > 0,
      checkIns: history.checkIns,
      today,
    }),
    stageReachedAt,
    pendingMilestones: milestones
      .filter((row) => row.celebratedAt === null)
      .map(({ id, reachedAt }) => ({ id, reachedAt })),
    celebrationsEnabled: metadata[KEYS.celebrations] !== 'false',
    confettiEnabled: metadata[KEYS.confetti] !== 'false',
  };
}

// The app and the widgets can ask at the same moment. One at a time keeps the one-time
// setup and milestone detection from running twice in parallel.
let queue: Promise<unknown> = Promise.resolve();

/** Rejects if any read fails; callers decide how to continue without the plant. */
export function loadPlant(
  loggedStreak: number,
  currency: CurrencyCode,
): Promise<PlantSnapshot> {
  const next = queue.then(
    () => load(loggedStreak, currency),
    () => load(loggedStreak, currency),
  );
  queue = next.catch(() => undefined);
  return next;
}

async function mutate(operation: () => Promise<unknown>): Promise<MutationResult> {
  try {
    await operation();
    emitDataChange('plant');
    return { success: true, data: undefined };
  } catch (error) {
    console.error('Unable to save plant change:', error);
    return { success: false, error };
  }
}

export function answerCheckIns(answers: { day: string; status: CheckInStatus }[]) {
  return mutate(() => saveCheckIns(answers));
}

export function skipCheckInsThrough(day: string) {
  return mutate(() => setMetadataValues({ [KEYS.skippedThrough]: day }));
}

/** An empty name goes back to "Your plant". */
export function savePlantName(name: string) {
  const value = name.trim().slice(0, PLANT_NAME_MAX_LENGTH);
  return mutate(() =>
    setMetadataValues({ [KEYS.name]: value, [KEYS.namePrompt]: 'done' }),
  );
}

export function dismissNamePrompt() {
  return mutate(() => setMetadataValues({ [KEYS.namePrompt]: 'done' }));
}

export function dismissPlantIntro() {
  return mutate(() => setMetadataValues({ [KEYS.intro]: 'done' }));
}

export function celebrate(ids: string[]) {
  return mutate(() => markMilestonesCelebrated(ids));
}

/** Only reads the saved name: unlike loadPlant, this never runs the one-time setup. */
export async function getPlantName(): Promise<string | null> {
  try {
    const values = await getMetadataValues([KEYS.name]);
    return values[KEYS.name] || null;
  } catch (error) {
    console.error('Unable to read plant name:', error);
    return null;
  }
}

export async function getCelebrationPreferences() {
  const values = await getMetadataValues([KEYS.celebrations, KEYS.confetti]);
  return {
    celebrationsEnabled: values[KEYS.celebrations] !== 'false',
    confettiEnabled: values[KEYS.confetti] !== 'false',
  };
}

export function saveCelebrationPreferences(input: {
  celebrationsEnabled: boolean;
  confettiEnabled: boolean;
}) {
  return mutate(() =>
    setMetadataValues({
      [KEYS.celebrations]: String(input.celebrationsEnabled),
      [KEYS.confetti]: String(input.confettiEnabled),
    }),
  );
}
