import { addDays, dayStart } from '../dayKey';
import {
  describeMilestone,
  detectMilestones,
  getNextGoal,
  planCelebrations,
} from '../milestones';
import { computePlant, type PlantInputs } from '../plant';

const TODAY = '2026-12-16';
const NOW = dayStart(TODAY) + 12 * 3_600_000;
const ago = (days: number) => addDays(TODAY, -days);

function detect(overrides: Partial<PlantInputs>, known: string[] = []) {
  const inputs: PlantInputs = {
    logDays: [],
    checkIns: [],
    baselines: [],
    plans: [],
    weeks: [],
    rescues: 0,
    today: TODAY,
    now: NOW,
    bestGoodDays: 0,
    setupDay: ago(40),
    skippedThrough: null,
    ...overrides,
  };
  return detectMilestones({
    model: computePlant(inputs),
    weeks: inputs.weeks,
    currency: 'INR',
    known: new Set(known),
    today: TODAY,
    now: NOW,
  });
}
const onTrack = (...days: number[]) =>
  days.map((day) => ({ day: ago(day), status: 'on_track' as const }));
const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('detectMilestones', () => {
  it('finds each stage once, dated the morning after the day that earned it', () => {
    const checkIns = onTrack(3, 2, 1);
    expect(detect({ checkIns })).toEqual([
      { id: 'stage_1', reachedAt: dayStart(ago(2)) },
      { id: 'stage_2', reachedAt: dayStart(TODAY) },
    ]);
    expect(detect({ checkIns }, ['stage_1', 'stage_2'])).toEqual([]);
  });

  it('finds money and craving thresholds', () => {
    const found = ids(
      detect({
        rescues: 10,
        checkIns: onTrack(1),
        baselines: [
          { createdAt: dayStart(ago(1)), cigarettesPerDay: 10, costPerCigaretteCents: 5000 },
        ],
      }),
    );
    expect(found).toEqual(
      expect.arrayContaining(['money_1', 'money_2', 'cravings_1', 'cravings_10']),
    );
    expect(found).not.toContain('money_3');
  });

  it('finds a full plan week only when all seven days were good', () => {
    const plan = {
      id: 4,
      status: 'active',
      startedAt: dayStart(ago(7)),
      updatedAt: dayStart(ago(7)),
      baselineCigarettesPerDay: 5,
    };
    const weeks = [
      { planId: 4, weekIndex: 0, startsAt: dayStart(ago(7)), targetCigarettesPerDay: 5 },
    ];
    expect(
      ids(detect({ plans: [plan], weeks, checkIns: onTrack(7, 6, 5, 4, 3, 2, 1) })),
    ).toEqual(expect.arrayContaining(['plan_week_4_1', 'under_target_first']));
    expect(
      ids(detect({ plans: [plan], weeks, checkIns: onTrack(7, 6, 5, 4, 3, 2) })),
    ).not.toContain('plan_week_4_1');
  });

  it('welcomes someone back after a slip at most once in seven days', () => {
    const checkIns = [...onTrack(1), { day: ago(2), status: 'had_more' as const }];
    expect(ids(detect({ checkIns }))).toContain(`comeback_${TODAY}`);
    expect(ids(detect({ checkIns }, [`comeback_${ago(3)}`]))).not.toContain(
      `comeback_${TODAY}`,
    );
  });
});

describe('planCelebrations', () => {
  const row = (id: string) => ({ id, reachedAt: NOW });
  const base = {
    pending: [row('stage_1'), row('stage_3'), row('stage_2'), row('money_1'), row('money_2')],
    currency: 'INR' as const,
    thirsty: false,
    enabled: true,
    bigShown: false,
    mediumShown: 0,
  };

  it('shows only the highest stage and retires the ones it passed', () => {
    const plan = planCelebrations(base);
    expect(plan.next?.id).toBe('stage_3');
    expect(plan.retire.sort()).toEqual(['stage_1', 'stage_2']);
  });

  it('shows one big per session, then at most two medium', () => {
    expect(planCelebrations({ ...base, bigShown: true }).next?.id).toBe('money_2');
    expect(planCelebrations({ ...base, bigShown: true, mediumShown: 2 }).next).toBeNull();
  });

  it('waits on a slip day and retires nothing', () => {
    expect(planCelebrations({ ...base, thirsty: true })).toEqual({ next: null, retire: [] });
  });

  it('retires everything silently when celebrations are off', () => {
    const plan = planCelebrations({ ...base, enabled: false });
    expect(plan.next).toBeNull();
    expect(plan.retire).toHaveLength(5);
  });

  it('ignores ids it does not know', () => {
    expect(describeMilestone('future_thing_1', 'INR')).toBeNull();
    expect(describeMilestone('money_99', 'INR')).toBeNull();
    expect(planCelebrations({ ...base, pending: [row('future_1')] }).next).toBeNull();
  });
});

describe('getNextGoal', () => {
  it('moves from savings to cravings, then ends', () => {
    expect(getNextGoal({ savedTotalCents: 15_000, blooms: 0 }, 'INR')).toEqual({
      kind: 'money',
      target: 500,
      remaining: 350,
      progress: 0.3,
    });
    expect(getNextGoal({ savedTotalCents: 1_000_000, blooms: 5 }, 'INR')).toMatchObject({
      kind: 'cravings',
      target: 10,
      remaining: 5,
    });
    expect(getNextGoal({ savedTotalCents: 1_000_000, blooms: 100 }, 'INR')).toBeNull();
  });
});
