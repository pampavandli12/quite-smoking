export type StatsPeriod = 'week' | 'month' | 'year';

export type SmokingBaseline = {
  cigarettesPerDay: number;
  costPerCigaretteCents: number;
};

export type DetailedWeeklyBreakdownItem = {
  count: number;
  date: string;
  day: string;
  progress: number;
};

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function getAverage(period: StatsPeriod, total: number) {
  if (total <= 0) {
    return 0;
  }

  if (period === 'week') {
    return Math.round(total / 7);
  }

  if (period === 'month') {
    return Math.round(total / 4);
  }

  return Math.round(total / 12);
}

export function getComparisonLabel(period: StatsPeriod) {
  if (period === 'week') {
    return 'last week';
  }

  if (period === 'month') {
    return 'last month';
  }

  return 'last year';
}

export function getCurrentPeriodLabel(period: StatsPeriod) {
  return period === 'week' ? 'week' : period === 'month' ? 'month' : 'year';
}

export function getAverageLabel(period: StatsPeriod) {
  if (period === 'week') {
    return 'Daily Average';
  }

  if (period === 'month') {
    return 'Weekly Average';
  }

  return 'Monthly Average';
}

export function getTotalLabel(period: StatsPeriod) {
  if (period === 'week') {
    return 'Total This Week';
  }

  if (period === 'month') {
    return 'Total This Month';
  }

  return 'Total This Year';
}

export function getPercentageChange(currentTotal: number, previousTotal: number) {
  return previousTotal > 0
    ? Math.round(((currentTotal - previousTotal) / previousTotal) * 100)
    : 0;
}

export function getSavings(
  baseline: SmokingBaseline | null,
  period: StatsPeriod,
  currentTotal: number,
  today = new Date(),
) {
  if (!baseline) {
    return { cigarettesSaved: 0, moneySaved: 0 };
  }

  let elapsedDays: number;

  if (period === 'week') {
    elapsedDays = today.getDay() + 1;
  } else if (period === 'month') {
    elapsedDays = today.getDate();
  } else {
    const currentDateUtc = Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    const yearStartUtc = Date.UTC(today.getFullYear(), 0, 1);
    elapsedDays =
      Math.floor((currentDateUtc - yearStartUtc) / 86_400_000) + 1;
  }

  const cigarettesSaved =
    baseline.cigarettesPerDay * elapsedDays - currentTotal;
  const moneySaved = Math.round(
    (cigarettesSaved * baseline.costPerCigaretteCents) / 100,
  );

  return { cigarettesSaved, moneySaved };
}

/**
 * Cigarettes avoided per chart bucket, using the same baseline rule as getSavings.
 * Buckets that have not started yet are 0, and so are buckets above the baseline.
 */
export function getAvoidedBreakdown(
  baseline: SmokingBaseline | null,
  period: StatsPeriod,
  counts: number[],
  today = new Date(),
): number[] {
  if (!baseline) return counts.map(() => 0);
  const year = today.getFullYear();
  const month = today.getMonth();
  const date = today.getDate();

  return counts.map((count, index) => {
    let days: number;
    if (period === 'week') {
      days = index <= today.getDay() ? 1 : 0;
    } else if (period === 'month') {
      const first = index * 7 + 1;
      const last = index === 3 ? 31 : first + 6;
      days = Math.max(0, Math.min(date, last) - first + 1);
    } else if (index === month) {
      days = date;
    } else {
      days = index < month ? new Date(year, index + 1, 0).getDate() : 0;
    }
    return days === 0 ? 0 : Math.max(0, baseline.cigarettesPerDay * days - count);
  });
}

export function createDetailedWeeklyBreakdown(
  dayCounts: number[],
  today = new Date(),
): DetailedWeeklyBreakdownItem[] {
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  return DAY_NAMES.map((_, index) => {
    const currentDay = new Date(startOfWeek);
    currentDay.setDate(startOfWeek.getDate() + index);
    const count = dayCounts[currentDay.getDay()] ?? 0;

    return {
      day: DAY_NAMES[currentDay.getDay()],
      date: currentDay.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      count,
      progress: count / 20,
    };
  });
}

export function getPreviousMonthRange(today = new Date()) {
  return {
    start: new Date(today.getFullYear(), today.getMonth() - 1, 1),
    end: new Date(
      today.getFullYear(),
      today.getMonth(),
      0,
      23,
      59,
      59,
      999,
    ),
  };
}

export function getPreviousYearRange(today = new Date()) {
  return {
    start: new Date(today.getFullYear() - 1, 0, 1),
    end: new Date(today.getFullYear() - 1, 11, 31, 23, 59, 59, 999),
  };
}
