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

const DAY_MS = 86_400_000;
const DAYS_PER_MONTH = 365.25 / 12;

export function getPeriodStart(period: StatsPeriod, now = new Date()) {
  if (period === 'week') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  }
  if (period === 'month') {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return new Date(now.getFullYear(), 0, 1);
}

/**
 * Average per day (week), per week (month) or per month (year).
 *
 * With `trackingStartMs`, divides by the time actually elapsed in the period
 * since tracking began (at least one unit), so a part-finished period or a
 * new user isn't averaged over time that hasn't happened yet. Without it,
 * divides by the whole period (7 days, 4 weeks, 12 months).
 */
export function getAverage(
  period: StatsPeriod,
  total: number,
  options?: { trackingStartMs: number | null; now?: Date },
) {
  if (total <= 0) {
    return 0;
  }

  if (!options) {
    return Math.round(total / (period === 'week' ? 7 : period === 'month' ? 4 : 12));
  }

  const now = options.now ?? new Date();
  const from = Math.max(
    getPeriodStart(period, now).getTime(),
    options.trackingStartMs ?? -Infinity,
  );
  const elapsedDays = Math.max(0, now.getTime() - from) / DAY_MS;
  const unitDays = period === 'week' ? 1 : period === 'month' ? 7 : DAYS_PER_MONTH;

  return Math.round(total / Math.max(1, elapsedDays / unitDays));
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

export function getTriggerMessage(trigger: string) {
  switch (trigger) {
    case 'stress':
      return 'Stress seems to be your biggest trigger. Try deep breathing or a short walk instead 🧘';
    case 'coffee':
      return 'Coffee often makes you want to smoke. How about switching to tea once a day? ☕➡️🍵';
    case 'alcohol':
      return "Alcohol is a strong trigger for smoking. Plan ahead if you're going out 🍺";
    case 'after meals':
      return 'Smoking after meals is common. Try brushing your teeth or chewing gum instead 🪥';
    case 'boredom':
      return 'Boredom is a sneaky trigger. Keep your hands busy with a quick hobby or game 🎮';
    case 'work pressure':
      return 'Work pressure often drives smoking. Step away for a 2-minute walk instead 🚶';
    case 'driving':
      return 'Driving can be a strong trigger. Keep sugar-free mints in your car 🚗';
    case 'phone scrolling / gaming':
      return 'Scrolling or gaming often pairs with smoking. Try short breaks without a cigarette 📱';
    case 'anxiety':
      return 'Anxiety can make you reach for cigarettes. Try a 5-minute meditation instead 🧘';
    case 'social situations':
      return 'Social situations can be tough. Plan your response ahead of time 👥';
    default:
      return `Looks like "${trigger}" is your top trigger. Can you think of a healthy alternative? 💡`;
  }
}