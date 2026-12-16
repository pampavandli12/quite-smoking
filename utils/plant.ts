import type {
  BaselineRow,
  CheckInStatus,
  PlanHistoryRow,
  PlantHistory,
  PlanWeekHistoryRow,
} from '@/db/plantQueries';
import { addDays, dayStart, daysBetween, toDayKey } from '@/utils/dayKey';

/** `phrase` completes "Basil is now …". */
export const PLANT_STAGES = [
  { id: 0, name: 'Seed', phrase: 'a seed', minGoodDays: 0, message: 'Every tree starts here.' },
  { id: 1, name: 'Sprout', phrase: 'a sprout', minGoodDays: 1, message: 'Your first day. It begins.' },
  { id: 2, name: 'Seedling', phrase: 'a seedling', minGoodDays: 3, message: 'Three days. It’s taking root.' },
  { id: 3, name: 'Young plant', phrase: 'a young plant', minGoodDays: 7, message: 'One week. Look how far you’ve come.' },
  { id: 4, name: 'Bush', phrase: 'a bush', minGoodDays: 14, message: 'Two weeks of choosing yourself.' },
  { id: 5, name: 'Budding', phrase: 'budding', minGoodDays: 21, message: 'Something beautiful is coming.' },
  { id: 6, name: 'Flowering', phrase: 'flowering', minGoodDays: 30, message: 'A month. You’re blooming.' },
  { id: 7, name: 'Young tree', phrase: 'a young tree', minGoodDays: 60, message: 'Strong roots now.' },
  { id: 8, name: 'Tree', phrase: 'a tree', minGoodDays: 90, message: 'Three months. You’ve grown so much.' },
  { id: 9, name: 'Fruiting tree', phrase: 'a fruiting tree', minGoodDays: 180, message: 'Half a year of new life.' },
  { id: 10, name: 'Great tree', phrase: 'a great tree', minGoodDays: 365, message: 'One year. Look what you’ve grown.' },
] as const;

/** The tree shown on the welcome slides and the paywall: the Great tree. */
export const SHOWCASE_PLANT_STAGE = 10;

export type PlantStage = (typeof PLANT_STAGES)[number];
export type DayStatus = 'good' | 'slip' | 'unknown';
export type PlantDay = { key: string; status: DayStatus; planId: number | null };

/** Unanswered days older than this are no longer asked about. */
export const CHECK_IN_WINDOW_DAYS = 7;

export type PlantInputs = Pick<
  PlantHistory,
  'logDays' | 'checkIns' | 'baselines' | 'plans' | 'weeks' | 'rescues'
> & {
  today: string;
  now: number;
  /** Highest good-day total ever saved. The plant never drops below it. */
  bestGoodDays: number;
  /** Day the plant feature was set up. Earlier quiet days count towards savings, as before. */
  setupDay: string | null;
  /** The user chose "Skip" for unanswered days up to and including this one. */
  skippedThrough: string | null;
};

export type PlantModel = {
  goodDays: number;
  /** Good days found in the data now; can be below `goodDays` after a past day is edited. */
  countedGoodDays: number;
  todayCount: number;
  stage: PlantStage;
  nextStage: PlantStage | null;
  goodDaysToNext: number;
  /** 0..1 between the current and next stage. */
  progress: number;
  state: 'healthy' | 'thirsty';
  goodStreak: number;
  bestGoodStreak: number;
  /** Finished days since tracking began, oldest first. */
  days: PlantDay[];
  /** Recent days still waiting for an answer, oldest first. */
  unansweredDays: string[];
  blooms: number;
  avoidedTotal: number;
  savedTotalCents: number;
  todayTarget: number;
};

export function stageForGoodDays(goodDays: number): PlantStage {
  let stage: PlantStage = PLANT_STAGES[0];
  for (const candidate of PLANT_STAGES) {
    if (goodDays >= candidate.minGoodDays) stage = candidate;
  }
  return stage;
}

function toMs(value: number | string) {
  const time = typeof value === 'number' ? value : new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}

type Baseline = { at: number; perDay: number; costCents: number };

function parseBaselines(rows: BaselineRow[]): Baseline[] {
  return rows
    .flatMap((row) => {
      const at = toMs(row.createdAt);
      return at === null
        ? []
        : [{ at, perDay: row.cigarettesPerDay, costCents: row.costPerCigaretteCents }];
    })
    .sort((a, b) => a.at - b.at);
}

function baselineAt(baselines: Baseline[], time: number): Baseline | undefined {
  let found: Baseline | undefined = baselines[0];
  for (const baseline of baselines) if (baseline.at <= time) found = baseline;
  return found;
}

function planAt(plans: PlanHistoryRow[], time: number): PlanHistoryRow | undefined {
  return plans.findLast(
    (plan) =>
      plan.startedAt <= time &&
      (plan.status === 'active' || plan.status === 'paused' || plan.updatedAt > time),
  );
}

function targetAt(
  time: number,
  baselines: Baseline[],
  plans: PlanHistoryRow[],
  weeks: PlanWeekHistoryRow[],
) {
  const plan = planAt(plans, time);
  if (plan) {
    const week = weeks.findLast(
      (item) => item.planId === plan.id && item.startsAt <= time,
    );
    return week?.targetCigarettesPerDay ?? plan.baselineCigarettesPerDay;
  }
  // Without a plan, a good day means smoking fewer than usual.
  return Math.max(0, (baselineAt(baselines, time)?.perDay ?? 1) - 1);
}

export function computePlant(input: PlantInputs): PlantModel {
  const { today, now, plans, weeks } = input;
  const counts = new Map(input.logDays.map((row) => [row.day, row.count]));
  const answers = new Map<string, CheckInStatus>(
    input.checkIns.map((row) => [row.day, row.status]),
  );
  const baselines = parseBaselines(input.baselines);

  // Targets can change during a day. Use the kinder one, so a mid-day change never
  // turns a day that was on track into a slip.
  const targetForDay = (key: string) => {
    const end = Math.min(now, dayStart(addDays(key, 1)) - 1);
    return Math.max(
      targetAt(dayStart(key), baselines, plans, weeks),
      targetAt(end, baselines, plans, weeks),
    );
  };

  const firstDay = [
    ...counts.keys(),
    ...answers.keys(),
    ...baselines.slice(0, 1).map((row) => toDayKey(row.at)),
  ]
    .sort()
    .at(0);

  const days: PlantDay[] = [];
  let counted = 0;
  let goodStreak = 0;
  let bestGoodStreak = 0;
  let avoided = 0;
  let savedCents = 0;

  for (let key = firstDay ?? today; key < today; key = addDays(key, 1)) {
    const count = counts.get(key) ?? 0;
    const answer = answers.get(key);
    let status: DayStatus = 'unknown';
    if (count > targetForDay(key) || answer === 'had_more') status = 'slip';
    else if (answer === 'on_track' || count > 0) status = 'good';

    const end = dayStart(addDays(key, 1)) - 1;
    days.push({ key, status, planId: planAt(plans, end)?.id ?? null });

    if (status === 'good') {
      counted += 1;
      goodStreak += 1;
      bestGoodStreak = Math.max(bestGoodStreak, goodStreak);
    } else {
      goodStreak = 0;
    }

    // Quiet days before the plant existed were always treated as smoke-free. From then
    // on, a quiet day adds nothing until the user confirms it.
    const trusted =
      count > 0 ||
      answer === 'on_track' ||
      (answer === undefined && (input.setupDay === null || key < input.setupDay));
    const baseline = baselineAt(baselines, end);
    if (trusted && baseline) {
      avoided += baseline.perDay - count;
      savedCents += (baseline.perDay - count) * baseline.costCents;
    }
  }

  const goodDays = Math.max(counted, input.bestGoodDays);
  const stage = stageForGoodDays(goodDays);
  const nextStage = PLANT_STAGES[stage.id + 1] ?? null;
  const todayTarget = targetForDay(today);
  const oldestAsked = addDays(today, -CHECK_IN_WINDOW_DAYS);

  return {
    goodDays,
    countedGoodDays: counted,
    todayCount: counts.get(today) ?? 0,
    stage,
    nextStage,
    goodDaysToNext: nextStage ? nextStage.minGoodDays - goodDays : 0,
    progress: nextStage
      ? (goodDays - stage.minGoodDays) / (nextStage.minGoodDays - stage.minGoodDays)
      : 1,
    state: (counts.get(today) ?? 0) > todayTarget ? 'thirsty' : 'healthy',
    goodStreak,
    bestGoodStreak,
    days,
    unansweredDays: days
      .filter(
        (day) =>
          day.status === 'unknown' &&
          day.key >= oldestAsked &&
          (input.skippedThrough === null || day.key > input.skippedThrough),
      )
      .map((day) => day.key),
    blooms: input.rescues,
    avoidedTotal: Math.max(0, avoided),
    savedTotalCents: Math.max(0, savedCents),
    todayTarget,
  };
}

/**
 * The smoke-free streak the app has always shown, plus what check-ins now tell us:
 * - someone who never logged a cigarette gets credit for the days they confirmed;
 * - a day answered "Had a few more" ends the streak even without a log.
 */
export function resolveSmokeFreeStreak(input: {
  loggedStreak: number;
  hasLogs: boolean;
  checkIns: { day: string; status: CheckInStatus }[];
  today: string;
}): number {
  const { today } = input;
  const answers = new Map(input.checkIns.map((row) => [row.day, row.status]));

  if (!input.hasLogs) {
    let streak = 0;
    while (answers.get(addDays(today, -(streak + 1))) === 'on_track') streak += 1;
    return streak;
  }

  const lastSlip = input.checkIns
    .filter((row) => row.status === 'had_more' && row.day < today)
    .map((row) => row.day)
    .sort()
    .at(-1);
  return lastSlip === undefined
    ? input.loggedStreak
    : Math.min(input.loggedStreak, daysBetween(lastSlip, today) - 1);
}
