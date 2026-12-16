import type { PlanWeekHistoryRow } from '@/db/plantQueries';
import type { CurrencyCode } from '@/utils/currency';
import { addDays, dayStart, toDayKey } from '@/utils/dayKey';
import { PLANT_STAGES, type PlantModel } from '@/utils/plant';

export type MilestoneTier = 'big' | 'medium';

export const MONEY_THRESHOLDS: Record<CurrencyCode, readonly number[]> = {
  INR: [100, 500, 1000, 5000, 10000],
  USD: [10, 50, 100, 500, 1000],
  CAD: [10, 50, 100, 500, 1000],
  GBP: [10, 50, 100, 500, 1000],
};
export const CRAVING_THRESHOLDS = [1, 10, 50, 100] as const;
const COMEBACK_GAP_DAYS = 7;
const WEEK_MS = 604_800_000;

export type ReachedMilestone = { id: string; reachedAt: number };

export type Milestone =
  | { kind: 'stage'; tier: 'big'; stageId: number }
  | { kind: 'money'; tier: 'medium'; amount: number }
  | { kind: 'cravings'; tier: 'medium'; count: number }
  | { kind: 'first_on_plan'; tier: 'medium' }
  | { kind: 'plan_week'; tier: 'medium'; week: number }
  | { kind: 'comeback'; tier: 'medium' };

/** Returns null for an id this version doesn't know, for example after a downgrade. */
export function describeMilestone(id: string, currency: CurrencyCode): Milestone | null {
  const numbers = id.split('_').map(Number).filter(Number.isFinite);
  const last = numbers.at(-1);
  if (id === 'under_target_first') return { kind: 'first_on_plan', tier: 'medium' };
  if (id.startsWith('comeback_')) return { kind: 'comeback', tier: 'medium' };
  if (last === undefined) return null;
  if (id.startsWith('stage_') && PLANT_STAGES[last]) {
    return { kind: 'stage', tier: 'big', stageId: last };
  }
  if (id.startsWith('money_')) {
    const amount = MONEY_THRESHOLDS[currency][last - 1];
    return amount === undefined ? null : { kind: 'money', tier: 'medium', amount };
  }
  if (id.startsWith('cravings_')) return { kind: 'cravings', tier: 'medium', count: last };
  if (id.startsWith('plan_week_')) return { kind: 'plan_week', tier: 'medium', week: last };
  return null;
}

/** Milestones reached but not yet recorded. Ids are permanent, so each is found once. */
export function detectMilestones(input: {
  model: PlantModel;
  weeks: PlanWeekHistoryRow[];
  currency: CurrencyCode;
  known: ReadonlySet<string>;
  today: string;
  now: number;
}): ReachedMilestone[] {
  const { model, known, now } = input;
  const found: ReachedMilestone[] = [];
  const add = (id: string, reachedAt = now) => {
    if (!known.has(id)) found.push({ id, reachedAt: Math.min(reachedAt, now) });
  };

  const goodDays = model.days.filter((day) => day.status === 'good');
  for (const stage of PLANT_STAGES.slice(1)) {
    if (model.goodDays < stage.minGoodDays) break;
    const day = goodDays[stage.minGoodDays - 1];
    // A day counts once it is over, so the stage is reached the next morning.
    add(`stage_${stage.id}`, day ? dayStart(addDays(day.key, 1)) : now);
  }

  MONEY_THRESHOLDS[input.currency].forEach((amount, index) => {
    if (model.savedTotalCents >= amount * 100) add(`money_${index + 1}`);
  });
  for (const count of CRAVING_THRESHOLDS) {
    if (model.blooms >= count) add(`cravings_${count}`);
  }

  if (goodDays.some((day) => day.planId !== null)) add('under_target_first');

  const statusByDay = new Map(model.days.map((day) => [day.key, day]));
  for (const week of input.weeks) {
    if (week.startsAt + WEEK_MS > now) continue;
    const first = toDayKey(week.startsAt);
    const complete = Array.from({ length: 7 }, (_, index) =>
      statusByDay.get(addDays(first, index)),
    ).every((day) => day?.status === 'good' && day.planId === week.planId);
    if (complete) {
      add(
        `plan_week_${week.planId}_${week.weekIndex + 1}`,
        dayStart(addDays(first, 7)),
      );
    }
  }

  const yesterday = model.days.at(-1);
  const before = model.days.at(-2);
  if (yesterday?.status === 'good' && before?.status === 'slip') {
    const recent = [...known].some(
      (id) =>
        id.startsWith('comeback_') &&
        id.slice('comeback_'.length) > addDays(input.today, -COMEBACK_GAP_DAYS),
    );
    if (!recent) add(`comeback_${input.today}`);
  }

  return found;
}

/**
 * What to show now, and what to retire silently. Only the highest stage is shown; the
 * stages it passed are marked as done.
 */
export function planCelebrations(input: {
  pending: ReachedMilestone[];
  currency: CurrencyCode;
  thirsty: boolean;
  enabled: boolean;
  bigShown: boolean;
  mediumShown: number;
}): { next: (ReachedMilestone & { milestone: Milestone }) | null; retire: string[] } {
  const known = input.pending.flatMap((row) => {
    const milestone = describeMilestone(row.id, input.currency);
    return milestone ? [{ ...row, milestone }] : [];
  });
  if (!input.enabled) return { next: null, retire: known.map((row) => row.id) };
  if (input.thirsty) return { next: null, retire: [] };

  const stages = known
    .filter((row) => row.milestone.kind === 'stage')
    .sort((a, b) => Number(b.id.split('_')[1]) - Number(a.id.split('_')[1]));
  const retire = stages.slice(1).map((row) => row.id);
  if (stages[0] && !input.bigShown) return { next: stages[0], retire };

  const medium = known.filter((row) => row.milestone.tier === 'medium');
  // Of several amounts or counts reached together, only the largest is worth showing.
  const keep: typeof medium = [];
  for (const kind of ['comeback', 'plan_week', 'money', 'cravings', 'first_on_plan']) {
    const same = medium
      .filter((row) => row.milestone.kind === kind)
      .sort((a, b) => b.id.localeCompare(a.id, 'en', { numeric: true }));
    if (same[0]) keep.push(same[0]);
    retire.push(...same.slice(1).map((row) => row.id));
  }
  return { next: input.mediumShown < 2 ? (keep[0] ?? null) : null, retire };
}

export type NextGoal = {
  kind: 'money' | 'cravings';
  target: number;
  remaining: number;
  progress: number;
};

/** The next savings amount, or the next craving count once every amount is reached. */
export function getNextGoal(
  model: Pick<PlantModel, 'savedTotalCents' | 'blooms'>,
  currency: CurrencyCode,
): NextGoal | null {
  const saved = Math.floor(model.savedTotalCents / 100);
  const amount = MONEY_THRESHOLDS[currency].find((value) => saved < value);
  if (amount !== undefined) {
    return {
      kind: 'money',
      target: amount,
      remaining: amount - saved,
      progress: saved / amount,
    };
  }
  const count = CRAVING_THRESHOLDS.find((value) => model.blooms < value);
  return count === undefined
    ? null
    : {
        kind: 'cravings',
        target: count,
        remaining: count - model.blooms,
        progress: model.blooms / count,
      };
}
