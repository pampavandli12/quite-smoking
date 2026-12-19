import {
  createDetailedWeeklyBreakdown,
  getAverage,
  getAverageLabel,
  getComparisonLabel,
  getCurrentPeriodLabel,
  getPercentageChange,
  getTotalLabel,
  getTriggerMessage,
  getPreviousMonthRange,
  getPreviousYearRange,
} from '../statistics';

describe('statistics calculations', () => {
  test.each([
    ['week', 14, 2],
    ['month', 14, 4],
    ['year', 25, 2],
    ['week', 0, 0],
    ['week', -1, 0],
  ] as const)('calculates the %s average', (period, total, expected) => {
    expect(getAverage(period, total)).toBe(expected);
  });

  describe('average over tracked time', () => {
    const at = (m: number, d: number, h = 0) => new Date(2026, m, d, h);

    test('divides a part-finished week by the days elapsed', () => {
      // Sat 19 Dec 2026 at noon: 6.5 days into the week.
      expect(getAverage('week', 26, { trackingStartMs: null, now: at(11, 19, 12) })).toBe(4);
      expect(getAverage('week', 13, { trackingStartMs: null, now: at(11, 16, 12) })).toBe(4);
    });

    test('divides the year by months tracked, not twelve', () => {
      const trackingStartMs = at(8, 19, 9).getTime();
      expect(
        getAverage('year', 466, { trackingStartMs, now: at(11, 19, 16) }),
      ).toBe(155);
    });

    test('divides the month by weeks tracked', () => {
      expect(
        getAverage('month', 59, { trackingStartMs: null, now: at(11, 19, 16) }),
      ).toBe(22);
    });

    test('never divides by less than one unit', () => {
      const trackingStartMs = at(11, 19, 9).getTime();
      expect(getAverage('week', 3, { trackingStartMs, now: at(11, 19, 12) })).toBe(3);
      expect(getAverage('year', 40, { trackingStartMs, now: at(11, 19, 12) })).toBe(40);
    });

    test('returns zero without logs', () => {
      expect(getAverage('year', 0, { trackingStartMs: null, now: at(11, 19) })).toBe(0);
    });
  });

  test.each([
    ['week', 'last week', 'week', 'Daily Average', 'Total This Week'],
    ['month', 'last month', 'month', 'Weekly Average', 'Total This Month'],
    ['year', 'last year', 'year', 'Monthly Average', 'Total This Year'],
  ] as const)(
    'keeps labels stable for %s',
    (period, comparison, current, average, total) => {
      expect(getComparisonLabel(period)).toBe(comparison);
      expect(getCurrentPeriodLabel(period)).toBe(current);
      expect(getAverageLabel(period)).toBe(average);
      expect(getTotalLabel(period)).toBe(total);
    },
  );

  test.each([
    [8, 10, -20],
    [12, 10, 20],
    [10, 10, 0],
    [10, 0, 0],
  ])(
    'calculates percentage change from %i to %i',
    (current, previous, expected) => {
      expect(getPercentageChange(current, previous)).toBe(expected);
    },
  );

  test('builds the existing Sunday-first detailed weekly breakdown', () => {
    const breakdown = createDetailedWeeklyBreakdown(
      [1, 2, 3, 4, 5, 6, 7],
      new Date(2026, 6, 29),
    );

    expect(breakdown.map(({ day, count, progress }) => ({
      day,
      count,
      progress,
    }))).toEqual([
      { day: 'Sunday', count: 1, progress: 0.05 },
      { day: 'Monday', count: 2, progress: 0.1 },
      { day: 'Tuesday', count: 3, progress: 0.15 },
      { day: 'Wednesday', count: 4, progress: 0.2 },
      { day: 'Thursday', count: 5, progress: 0.25 },
      { day: 'Friday', count: 6, progress: 0.3 },
      { day: 'Saturday', count: 7, progress: 0.35 },
    ]);
  });

  test('creates the previous calendar month range', () => {
    const range = getPreviousMonthRange(new Date(2026, 0, 15));

    expect(range.start).toEqual(new Date(2025, 11, 1));
    expect(range.end).toEqual(new Date(2025, 11, 31, 23, 59, 59, 999));
  });

  test('creates the previous calendar year range', () => {
    const range = getPreviousYearRange(new Date(2026, 6, 15));

    expect(range.start).toEqual(new Date(2025, 0, 1));
    expect(range.end).toEqual(new Date(2025, 11, 31, 23, 59, 59, 999));
  });

  describe('getTriggerMessage', () => {
    test.each([
      ['stress', 'Stress seems to be your biggest trigger. Try deep breathing or a short walk instead 🧘'],
      ['coffee', 'Coffee often makes you want to smoke. How about switching to tea once a day? ☕➡️🍵'],
      ['alcohol', "Alcohol is a strong trigger for smoking. Plan ahead if you're going out 🍺"],
      ['after meals', 'Smoking after meals is common. Try brushing your teeth or chewing gum instead 🪥'],
      ['boredom', 'Boredom is a sneaky trigger. Keep your hands busy with a quick hobby or game 🎮'],
      ['work pressure', 'Work pressure often drives smoking. Step away for a 2-minute walk instead 🚶'],
      ['driving', 'Driving can be a strong trigger. Keep sugar-free mints in your car 🚗'],
      ['phone scrolling / gaming', 'Scrolling or gaming often pairs with smoking. Try short breaks without a cigarette 📱'],
      ['anxiety', 'Anxiety can make you reach for cigarettes. Try a 5-minute meditation instead 🧘'],
      ['social situations', 'Social situations can be tough. Plan your response ahead of time 👥'],
    ])('keeps the %s message unchanged', (trigger, message) => {
      expect(getTriggerMessage(trigger)).toBe(message);
    });

    test('names any other trigger in the fallback message', () => {
      expect(getTriggerMessage('habit')).toBe(
        'Looks like "habit" is your top trigger. Can you think of a healthy alternative? 💡',
      );
    });
  });
});
