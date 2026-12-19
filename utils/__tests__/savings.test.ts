import {
  buildSavingsLedger,
  formatDayKey,
  getMoneyInsights,
  getNextMilestone,
  getPeriodSavings,
  getRemainingDaysInMonth,
  summarizeSavings,
  type SavingsSettingsRow,
} from '@/utils/savings';

const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m, d, h, min, 0, 0);

const setting = (
  date: Date,
  cigarettesPerDay: number,
  costPerCigaretteCents: number,
): SavingsSettingsRow => ({
  cigarettesPerDay,
  costPerCigaretteCents,
  createdAt: date.getTime(),
});

describe('buildSavingsLedger', () => {
  test('returns an empty ledger without settings', () => {
    const ledger = buildSavingsLedger({ settingsHistory: [], dailyCounts: {} });
    expect(ledger.trackingStartMs).toBeNull();
    expect(ledger.days).toEqual([]);
    expect(summarizeSavings(ledger).savedCents).toBe(0);
    expect(getMoneyInsights(ledger).nextMilestone).toBeNull();
  });

  test('gives no credit for days before setup when joining mid-year', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 11, 15), 20, 50)],
      dailyCounts: {},
      now: at(2026, 11, 17),
    });
    const year = getPeriodSavings(ledger, 'year', at(2026, 11, 17));

    // 15th and 16th in full; the 17th has 0 elapsed at midnight.
    expect(year.cigarettesAvoided).toBe(40);
    expect(year.savedCents).toBe(2000);
    expect(year.startedWithinRange).toBe(true);
  });

  test('pro-rates the setup day and today by elapsed time', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 5, 1, 18), 24, 100)],
      dailyCounts: {},
      now: at(2026, 5, 2, 6),
    });

    expect(ledger.days.map((day) => day.expected)).toEqual([6, 6]);
    expect(summarizeSavings(ledger).savedCents).toBe(1200);
  });

  test('pro-rates a same-day setup between setup and now', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 5, 1, 6), 24, 100)],
      dailyCounts: { '2026-06-01': 1 },
      now: at(2026, 5, 1, 12),
    });

    expect(ledger.days).toHaveLength(1);
    expect(ledger.days[0].expected).toBe(6);
    expect(ledger.days[0].savedCents).toBe(500);
  });

  test('applies a price change from its day onward without repricing the past', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [
        setting(at(2026, 0, 1), 10, 100),
        setting(at(2026, 0, 3, 15), 10, 200),
      ],
      dailyCounts: {},
      now: at(2026, 0, 5),
    });

    expect(ledger.days.map((day) => day.priceCents)).toEqual([
      100, 100, 200, 200, 200,
    ]);
    // Jan 1–2 at 100, Jan 3–4 at 200, Jan 5 has no elapsed time.
    expect(summarizeSavings(ledger).savedCents).toBe(6000);
    expect(summarizeSavings(ledger).singlePrice).toBe(false);
  });

  test('keeps the original baseline when cigarettes per day is lowered later', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [
        setting(at(2026, 0, 1), 20, 50),
        setting(at(2026, 0, 2), 5, 50),
      ],
      dailyCounts: { '2026-01-02': 5 },
      now: at(2026, 0, 3),
    });

    expect(ledger.baselinePerDay).toBe(20);
    expect(ledger.days[1].expected).toBe(20);
    expect(summarizeSavings(ledger).cigarettesAvoided).toBe(35);
  });

  test('produces negative net savings on days above baseline', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 0, 1), 5, 100)],
      dailyCounts: { '2026-01-01': 8, '2026-01-02': 2 },
      now: at(2026, 0, 3),
    });

    expect(ledger.days.map((day) => day.savedCents)).toEqual([-300, 300, 0]);
    expect(summarizeSavings(ledger).savedCents).toBe(0);
  });

  test('ignores logs keyed before tracking started', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 0, 10), 10, 100)],
      dailyCounts: { '2026-01-05': 30 },
      now: at(2026, 0, 11),
    });

    expect(summarizeSavings(ledger).spentCents).toBe(0);
  });

  test('accepts legacy string timestamps', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [
        { cigarettesPerDay: 10, costPerCigaretteCents: 100, createdAt: String(at(2026, 0, 1).getTime()) },
      ],
      dailyCounts: {},
      now: at(2026, 0, 2),
    });

    expect(ledger.days).toHaveLength(2);
  });

  test('treats every calendar day as one day across DST changes', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 2, 1), 10, 100)],
      dailyCounts: {},
      now: at(2026, 10, 30),
    });
    const keys = ledger.days.map((day) => day.key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys[0]).toBe('2026-03-01');
    expect(keys.at(-1)).toBe(formatDayKey(at(2026, 10, 30)));
    expect(ledger.days.slice(0, -1).every((day) => day.fraction === 1)).toBe(true);
  });
});

describe('getMoneyInsights', () => {
  test('withholds pace and projections until there are three full days', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 0, 1, 12), 10, 100)],
      dailyCounts: {},
      now: at(2026, 0, 3, 12),
    });
    const insights = getMoneyInsights(ledger, at(2026, 0, 3, 12));

    expect(insights.fullDays).toBe(1);
    expect(insights.pace7dCents).toBeNull();
    expect(insights.projectedYearCents).toBeNull();
  });

  test('projects from the trailing full-day pace', () => {
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 0, 1), 10, 100)],
      dailyCounts: { '2026-01-01': 10, '2026-01-02': 5, '2026-01-03': 0 },
      now: at(2026, 0, 4, 12),
    });
    const insights = getMoneyInsights(ledger, at(2026, 0, 4, 12));

    expect(insights.fullDays).toBe(3);
    expect(insights.pace7dCents).toBe(500);
    // Month so far: Jan 1–3 (1500) + half of Jan 4 (500) = 2000,
    // then 27.5 days left × 500 a day = 13750.
    expect(insights.projectedMonthCents).toBe(15750);
    expect(insights.projectedYearCents).toBe(182500);
    expect(insights.todaySavedCents).toBe(500);
    expect(insights.savingsRate).toBeCloseTo(2000 / 3500);
  });
});

describe('getNextMilestone', () => {
  test('walks the ladder of baseline spend', () => {
    expect(getNextMilestone(0, 1000)).toEqual({
      label: "a day's cigarettes",
      targetCents: 1000,
      progress: 0,
    });
    expect(getNextMilestone(3500, 1000)?.targetCents).toBe(7000);
    expect(getNextMilestone(400_000, 1000)).toEqual({
      label: "2 years' cigarettes",
      targetCents: 730_000,
      progress: 400_000 / 730_000,
    });
    expect(getNextMilestone(100, 0)).toBeNull();
  });
});

describe('getRemainingDaysInMonth', () => {
  test('counts whole days after today plus what is left of today', () => {
    expect(getRemainingDaysInMonth(at(2026, 11, 19, 12))).toBe(12.5);
    expect(getRemainingDaysInMonth(at(2026, 1, 28, 0))).toBe(1);
    expect(getRemainingDaysInMonth(at(2026, 0, 1, 18))).toBe(30.25);
  });

  test('projects the month from month-to-date when tracking began mid-month', () => {
    const now = at(2026, 11, 19, 12);
    const ledger = buildSavingsLedger({
      settingsHistory: [setting(at(2026, 11, 10), 10, 100)],
      dailyCounts: {},
      now,
    });
    const insights = getMoneyInsights(ledger, now);

    // Dec 10–18 full (9 × 1000) + half of Dec 19 (500) so far,
    // plus 12.5 days left × 1000.
    expect(insights.projectedMonthCents).toBe(9500 + 12500);
  });
});
