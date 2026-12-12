import { readHomeStats, type SmokingLogTimestampRow } from '@/db';
import { getActiveQuitPlan } from '@/services/quitPlanService';
import { getUserPreferences } from '@/services/preferencesService';
import { type CurrencyCode } from '@/utils/currency';

export type HomeSnapshot = {
  today: number;
  yesterday: number;
  logs: SmokingLogTimestampRow[];
  weekly: number[];
  streak: number;
  dailyTarget: number;
  moneySaved: number;
  currencyCode: CurrencyCode;
};

// Rejects if any read fails; callers must show an error rather than a zero count.
export async function getHomeSnapshot(): Promise<HomeSnapshot> {
  const [stats, plan, preferences] = await Promise.all([
    readHomeStats(),
    getActiveQuitPlan(),
    getUserPreferences(),
  ]);
  const { today, yesterday, logs, weekly, streak, settings } = stats;
  const dailyTarget = plan?.currentDailyTarget ?? settings?.cigarettesPerDay ?? 0;
  const avoided = Math.max(0, dailyTarget - today);

  return {
    today,
    yesterday,
    logs,
    weekly,
    streak,
    dailyTarget,
    moneySaved: avoided * ((settings?.costPerCigaretteCents ?? 0) / 100),
    currencyCode: preferences.currencyCode,
  };
}
