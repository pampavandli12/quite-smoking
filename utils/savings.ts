import { getPeriodStart, type StatsPeriod } from '@/utils/statistics';

/**
 * Savings ledger: one entry per local day since the user set their baseline.
 *
 * - Baseline cigarettes/day is pinned to the first settings row, so lowering
 *   it later never shrinks savings.
 * - Price is effective-dated: each day uses the latest price saved before the
 *   day ended, so a price change never reprices the past.
 * - The setup day and today are pro-rated by elapsed time.
 * - savedCents = baselineCostCents − spentCents, signed (days above baseline
 *   reduce the total).
 */

export type SavingsSettingsRow = {
  cigarettesPerDay: number;
  costPerCigaretteCents: number;
  createdAt: number | string;
};

export type LedgerDay = {
  key: string;
  startMs: number;
  /** Share of the day counted (1 for full days). */
  fraction: number;
  expected: number;
  smoked: number;
  priceCents: number;
  baselineCostCents: number;
  spentCents: number;
  savedCents: number;
};

export type SavingsLedger = {
  trackingStartMs: number | null;
  baselinePerDay: number;
  currentPriceCents: number;
  days: LedgerDay[];
};

export type SavingsSummary = {
  cigarettesAvoided: number;
  savedCents: number;
  spentCents: number;
  baselineCostCents: number;
  days: number;
  /** True when one price covers every day in the summary. */
  singlePrice: boolean;
  priceCents: number;
  /** True when the requested range began before tracking did. */
  startedWithinRange: boolean;
};

export type SavingsMilestone = {
  label: string;
  targetCents: number;
  progress: number;
};

export type MoneyInsights = {
  lifetime: SavingsSummary;
  todaySavedCents: number;
  savingsRate: number;
  fullDays: number;
  pace7dCents: number | null;
  pace30dCents: number | null;
  /** Saved so far this month plus the 30-day pace for the rest of it. */
  projectedMonthCents: number | null;
  /** The 30-day pace over the next 365 days. */
  projectedYearCents: number | null;
  nextMilestone: SavingsMilestone | null;
};

export const MIN_DAYS_FOR_PROJECTION = 3;

const EMPTY_LEDGER: SavingsLedger = {
  trackingStartMs: null,
  baselinePerDay: 0,
  currentPriceCents: 0,
  days: [],
};

export function formatDayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function toEpochMs(value: number | string): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const numeric = Number(value);
  if (value.trim() !== '' && Number.isFinite(numeric)) {
    return numeric;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function startOfLocalDay(ms: number) {
  const date = new Date(ms);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function nextLocalDay(date: Date) {
  // Calendar arithmetic keeps DST days at 23/25 hours instead of drifting.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

export function buildSavingsLedger({
  settingsHistory,
  dailyCounts,
  now = new Date(),
}: {
  settingsHistory: SavingsSettingsRow[];
  dailyCounts: Record<string, number>;
  now?: Date;
}): SavingsLedger {
  const history = settingsHistory
    .map((row) => ({ ...row, createdMs: toEpochMs(row.createdAt) }))
    .filter(
      (row): row is typeof row & { createdMs: number } =>
        row.createdMs !== null &&
        row.cigarettesPerDay > 0 &&
        row.costPerCigaretteCents >= 0,
    )
    .sort((a, b) => a.createdMs - b.createdMs);

  if (history.length === 0) {
    return EMPTY_LEDGER;
  }

  const nowMs = now.getTime();
  const trackingStartMs = Math.min(history[0].createdMs, nowMs);
  const baselinePerDay = history[0].cigarettesPerDay;
  const days: LedgerDay[] = [];
  let priceIndex = 0;

  for (
    let dayStart = startOfLocalDay(trackingStartMs);
    dayStart.getTime() <= nowMs;
    dayStart = nextLocalDay(dayStart)
  ) {
    const startMs = dayStart.getTime();
    const endMs = nextLocalDay(dayStart).getTime();
    const countedFrom = Math.max(startMs, trackingStartMs);
    const countedTo = Math.min(endMs, nowMs);
    const fraction = Math.max(0, Math.min(1, (countedTo - countedFrom) / (endMs - startMs)));

    while (
      priceIndex + 1 < history.length &&
      history[priceIndex + 1].createdMs < endMs
    ) {
      priceIndex += 1;
    }

    const key = formatDayKey(dayStart);
    const priceCents = history[priceIndex].costPerCigaretteCents;
    const expected = baselinePerDay * fraction;
    const smoked = Math.max(0, dailyCounts[key] ?? 0);
    const baselineCostCents = Math.round(expected * priceCents);
    const spentCents = smoked * priceCents;

    days.push({
      key,
      startMs,
      fraction,
      expected,
      smoked,
      priceCents,
      baselineCostCents,
      spentCents,
      savedCents: baselineCostCents - spentCents,
    });
  }

  return {
    trackingStartMs,
    baselinePerDay,
    currentPriceCents: history[history.length - 1].costPerCigaretteCents,
    days,
  };
}

export function summarizeSavings(
  ledger: SavingsLedger,
  range?: { start: Date; end?: Date },
): SavingsSummary {
  const startMs = range?.start.getTime() ?? -Infinity;
  const endMs = range?.end?.getTime() ?? Infinity;
  const days = ledger.days.filter(
    (day) => day.startMs >= startMs && day.startMs < endMs,
  );
  const summary: SavingsSummary = {
    cigarettesAvoided: 0,
    savedCents: 0,
    spentCents: 0,
    baselineCostCents: 0,
    days: days.length,
    singlePrice: true,
    priceCents: days[0]?.priceCents ?? ledger.currentPriceCents,
    startedWithinRange:
      ledger.trackingStartMs !== null && ledger.trackingStartMs > startMs,
  };

  for (const day of days) {
    summary.cigarettesAvoided += day.expected - day.smoked;
    summary.savedCents += day.savedCents;
    summary.spentCents += day.spentCents;
    summary.baselineCostCents += day.baselineCostCents;
    if (day.priceCents !== summary.priceCents) {
      summary.singlePrice = false;
    }
  }

  return summary;
}

export function getPeriodSavings(
  ledger: SavingsLedger,
  period: StatsPeriod,
  now = new Date(),
) {
  return summarizeSavings(ledger, { start: getPeriodStart(period, now) });
}

const MILESTONES: { days: number; label: string }[] = [
  { days: 1, label: "a day's cigarettes" },
  { days: 7, label: "a week's cigarettes" },
  { days: 30, label: "a month's cigarettes" },
  { days: 90, label: "3 months' cigarettes" },
  { days: 180, label: "6 months' cigarettes" },
  { days: 365, label: "a year's cigarettes" },
];

export function getNextMilestone(
  savedCents: number,
  dailyBaselineCents: number,
): SavingsMilestone | null {
  if (dailyBaselineCents <= 0) {
    return null;
  }
  const saved = Math.max(0, savedCents);
  for (const milestone of MILESTONES) {
    const targetCents = milestone.days * dailyBaselineCents;
    if (saved < targetCents) {
      return { label: milestone.label, targetCents, progress: saved / targetCents };
    }
  }
  const years = Math.floor(saved / (365 * dailyBaselineCents)) + 1;
  const targetCents = years * 365 * dailyBaselineCents;
  return {
    label: `${years} years' cigarettes`,
    targetCents,
    progress: saved / targetCents,
  };
}

function averageSaved(days: LedgerDay[]) {
  if (days.length === 0) {
    return null;
  }
  return Math.round(
    days.reduce((sum, day) => sum + day.savedCents, 0) / days.length,
  );
}

/** Days left in the current month, counting the unelapsed part of today. */
export function getRemainingDaysInMonth(now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const todayLeft =
    (startOfTomorrow.getTime() - now.getTime()) /
    (startOfTomorrow.getTime() - startOfToday.getTime());
  return daysInMonth - now.getDate() + todayLeft;
}

export function getMoneyInsights(
  ledger: SavingsLedger,
  now = new Date(),
): MoneyInsights {
  const lifetime = summarizeSavings(ledger);
  const todayKey = formatDayKey(now);
  const today = ledger.days.find((day) => day.key === todayKey);
  const fullDays = ledger.days.filter(
    (day) => day.key !== todayKey && day.fraction >= 1,
  );
  const enoughHistory = fullDays.length >= MIN_DAYS_FOR_PROJECTION;
  const pace7dCents = enoughHistory ? averageSaved(fullDays.slice(-7)) : null;
  const pace30dCents = enoughHistory ? averageSaved(fullDays.slice(-30)) : null;

  return {
    lifetime,
    todaySavedCents: today?.savedCents ?? 0,
    savingsRate:
      lifetime.baselineCostCents > 0
        ? lifetime.savedCents / lifetime.baselineCostCents
        : 0,
    fullDays: fullDays.length,
    pace7dCents,
    pace30dCents,
    projectedMonthCents:
      pace30dCents === null
        ? null
        : getPeriodSavings(ledger, 'month', now).savedCents +
          Math.round(pace30dCents * getRemainingDaysInMonth(now)),
    projectedYearCents: pace30dCents === null ? null : pace30dCents * 365,
    nextMilestone: getNextMilestone(
      lifetime.savedCents,
      ledger.baselinePerDay * ledger.currentPriceCents,
    ),
  };
}
