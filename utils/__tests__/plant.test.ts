import { addDays, dayStart, daysBetween, toDayKey } from '../dayKey';
import {
  computePlant,
  PLANT_STAGES,
  resolveSmokeFreeStreak,
  stageForGoodDays,
  type PlantInputs,
} from '../plant';

const TODAY = '2026-12-16';
const at = (key: string, hour = 12) => dayStart(key) + hour * 3_600_000;
const ago = (days: number) => addDays(TODAY, -days);

function input(overrides: Partial<PlantInputs> = {}): PlantInputs {
  return {
    logDays: [],
    checkIns: [],
    baselines: [
      { createdAt: at(ago(10)), cigarettesPerDay: 10, costPerCigaretteCents: 2000 },
    ],
    plans: [],
    weeks: [],
    rescues: 0,
    today: TODAY,
    now: at(TODAY),
    bestGoodDays: 0,
    setupDay: ago(10),
    skippedThrough: null,
    ...overrides,
  };
}
const statusOf = (model: ReturnType<typeof computePlant>, key: string) =>
  model.days.find((day) => day.key === key)?.status;

describe('day keys', () => {
  it('moves across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(toDayKey(dayStart('2026-03-08'))).toBe('2026-03-08');
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
  });
});

describe('computePlant', () => {
  it.each(PLANT_STAGES.map((stage) => [stage.minGoodDays, stage.id]))(
    '%i good days is stage %i',
    (days, id) => {
      expect(stageForGoodDays(days).id).toBe(id);
      if (days > 0) expect(stageForGoodDays(days - 1).id).toBe(id - 1);
    },
  );

  it('without a plan, counts only days below the usual amount', () => {
    const model = computePlant(
      input({
        logDays: [
          { day: ago(3), count: 9 },
          { day: ago(2), count: 10 },
          { day: ago(1), count: 11 },
        ],
      }),
    );
    expect(statusOf(model, ago(3))).toBe('good');
    expect(statusOf(model, ago(2))).toBe('slip');
    expect(statusOf(model, ago(1))).toBe('slip');
    expect(model.goodDays).toBe(1);
  });

  it('uses the plan target that applied on each past day', () => {
    const model = computePlant(
      input({
        plans: [
          {
            id: 1,
            status: 'active',
            startedAt: at(ago(9), 0),
            updatedAt: at(ago(9), 0),
            baselineCigarettesPerDay: 10,
          },
        ],
        weeks: [
          { planId: 1, weekIndex: 0, startsAt: at(ago(9), 0), targetCigarettesPerDay: 8 },
          { planId: 1, weekIndex: 1, startsAt: at(ago(2), 0), targetCigarettesPerDay: 4 },
        ],
        logDays: [
          { day: ago(5), count: 8 },
          { day: ago(1), count: 8 },
        ],
      }),
    );
    expect(statusOf(model, ago(5))).toBe('good');
    expect(statusOf(model, ago(1))).toBe('slip');
    expect(model.todayTarget).toBe(4);
  });

  it('keeps an archived plan’s target for the days it covered', () => {
    const model = computePlant(
      input({
        plans: [
          {
            id: 1,
            status: 'archived',
            startedAt: at(ago(9)),
            updatedAt: at(ago(3)),
            baselineCigarettesPerDay: 2,
          },
        ],
        logDays: [
          { day: ago(6), count: 5 },
          { day: ago(1), count: 5 },
        ],
      }),
    );
    expect(statusOf(model, ago(6))).toBe('slip');
    expect(statusOf(model, ago(1))).toBe('good');
  });

  it('uses the kinder target on a day when the target changes', () => {
    const model = computePlant(
      input({
        plans: [
          {
            id: 1,
            status: 'active',
            startedAt: at(TODAY, 9),
            updatedAt: at(TODAY, 9),
            baselineCigarettesPerDay: 3,
          },
        ],
        logDays: [{ day: TODAY, count: 7 }],
      }),
    );
    expect(model.todayTarget).toBe(9);
    expect(model.state).toBe('healthy');
  });

  it('does not count quiet days until they are confirmed', () => {
    expect(computePlant(input()).goodDays).toBe(0);
    const model = computePlant(
      input({
        checkIns: [
          { day: ago(1), status: 'on_track' },
          { day: ago(2), status: 'had_more' },
        ],
      }),
    );
    expect(model.goodDays).toBe(1);
    expect(statusOf(model, ago(2))).toBe('slip');
  });

  it('lets logs over target override an on-track answer', () => {
    const model = computePlant(
      input({
        checkIns: [{ day: ago(1), status: 'on_track' }],
        logDays: [{ day: ago(1), count: 12 }],
      }),
    );
    expect(statusOf(model, ago(1))).toBe('slip');
  });

  it('is thirsty only today, and Undo clears it without touching growth', () => {
    const checkIns = [{ day: ago(1), status: 'on_track' as const }];
    const slipping = computePlant(input({ checkIns, logDays: [{ day: TODAY, count: 10 }] }));
    const undone = computePlant(input({ checkIns, logDays: [{ day: TODAY, count: 9 }] }));
    expect(slipping.state).toBe('thirsty');
    expect(undone.state).toBe('healthy');
    expect(slipping.goodDays).toBe(undone.goodDays);
    expect(slipping.stage).toBe(undone.stage);
  });

  it('never drops below the saved best', () => {
    const model = computePlant(
      input({ bestGoodDays: 8, logDays: [{ day: ago(1), count: 12 }] }),
    );
    expect(model.goodDays).toBe(8);
    expect(model.stage.name).toBe('Young plant');
    expect(model.goodDaysToNext).toBe(6);
  });

  it('asks about at most seven recent days and respects Skip', () => {
    expect(computePlant(input()).unansweredDays).toEqual(
      [7, 6, 5, 4, 3, 2, 1].map(ago),
    );
    expect(computePlant(input({ skippedThrough: ago(1) })).unansweredDays).toEqual([]);
  });

  it('asks nothing on the first day and ignores days after today', () => {
    const model = computePlant(
      input({
        baselines: [
          { createdAt: at(TODAY, 8), cigarettesPerDay: 10, costPerCigaretteCents: 100 },
        ],
        checkIns: [{ day: addDays(TODAY, 3), status: 'on_track' }],
        setupDay: TODAY,
      }),
    );
    expect(model.days).toEqual([]);
    expect(model.goodDays).toBe(0);
    expect(model.savedTotalCents).toBe(0);
  });

  it('counts quiet days towards savings only before setup or once confirmed', () => {
    const before = computePlant(input({ setupDay: TODAY }));
    expect(before.avoidedTotal).toBe(100);
    const after = computePlant(
      input({ checkIns: [{ day: ago(1), status: 'on_track' }] }),
    );
    expect(after.avoidedTotal).toBe(10);
    expect(after.savedTotalCents).toBe(20000);
  });

  it('resets the good-day streak on a slip but keeps the best', () => {
    const model = computePlant(
      input({
        checkIns: [
          { day: ago(5), status: 'on_track' },
          { day: ago(4), status: 'on_track' },
          { day: ago(3), status: 'had_more' },
          { day: ago(1), status: 'on_track' },
        ],
      }),
    );
    expect(model.bestGoodStreak).toBe(2);
    expect(model.goodStreak).toBe(1);
    expect(model.goodDays).toBe(3);
  });

  it('survives a missing or unreadable baseline', () => {
    expect(computePlant(input({ baselines: [] })).stage.id).toBe(0);
    expect(
      computePlant(
        input({
          baselines: [
            { createdAt: 'not-a-date', cigarettesPerDay: 10, costPerCigaretteCents: 1 },
          ],
          logDays: [{ day: ago(1), count: 1 }],
        }),
      ).goodDays,
    ).toBe(0);
  });
});

describe('resolveSmokeFreeStreak', () => {
  const base = { loggedStreak: 12, hasLogs: true, checkIns: [], today: TODAY };

  it('keeps the existing number for people with logs', () => {
    expect(resolveSmokeFreeStreak(base)).toBe(12);
    expect(
      resolveSmokeFreeStreak({
        ...base,
        checkIns: [{ day: ago(1), status: 'on_track' }],
      }),
    ).toBe(12);
  });

  it('ends at a day the user said had more', () => {
    expect(
      resolveSmokeFreeStreak({
        ...base,
        checkIns: [{ day: ago(3), status: 'had_more' }],
      }),
    ).toBe(2);
  });

  it('counts confirmed days for someone who has never logged', () => {
    expect(
      resolveSmokeFreeStreak({
        loggedStreak: 0,
        hasLogs: false,
        today: TODAY,
        checkIns: [1, 2].map((days) => ({ day: ago(days), status: 'on_track' as const })),
      }),
    ).toBe(2);
  });
});
