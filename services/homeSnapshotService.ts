import { readHomeStats, type SmokingLogTimestampRow } from '@/db';
import { getActiveQuitPlan } from '@/services/quitPlanService';
import { getUserPreferences } from '@/services/preferencesService';
import { getSavingsLedger } from '@/services/savingsService';
import { type CurrencyCode } from '@/utils/currency';
import { getMoneyInsights } from '@/utils/savings';

export type HomeSnapshot = {
  today: number;
  yesterday: number;
  logs: SmokingLogTimestampRow[];
  weekly: number[];
  streak: number;
  dailyTarget: number;
  /** Saved today against the original baseline, in currency units, never negative. */
  moneySaved: number;
  /** Net saved since the baseline was set, in cents (may be negative). */
  lifetimeSavedCents: number;
  currencyCode: CurrencyCode;
};

// Rejects if any read fails; callers must show an error rather than a zero count.
export async function getHomeSnapshot(): Promise<HomeSnapshot> {
  const now = new Date();
  const [stats, plan, preferences, ledger] = await Promise.all([
    readHomeStats(),
    getActiveQuitPlan(),
    getUserPreferences(),
    getSavingsLedger(now),
  ]);
  const { today, yesterday, logs, weekly, streak, settings } = stats;
  const dailyTarget = plan?.currentDailyTarget ?? settings?.cigarettesPerDay ?? 0;
  const insights = getMoneyInsights(ledger, now);

  return {
    today,
    yesterday,
    logs,
    weekly,
    streak,
    dailyTarget,
    moneySaved: Math.max(0, insights.todaySavedCents) / 100,
    lifetimeSavedCents: insights.lifetime.savedCents,
    currencyCode: preferences.currencyCode,
  };
}
