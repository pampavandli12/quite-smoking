import { readHomeStats, type SmokingLogTimestampRow } from '@/db';
import { getActiveQuitPlan } from '@/services/quitPlanService';
import { loadPlant, type PlantSnapshot } from '@/services/plantService';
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
  /** The user's reason from their current plan. */
  motivation: string | null;
  hasPlan: boolean;
  /** null: the plant could not be loaded. Everything else still works. */
  plant: PlantSnapshot | null;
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
  const plant = await loadPlant(streak, preferences.currencyCode).catch((error) => {
    console.error('Error loading plant:', error);
    return null;
  });
  const avoided = Math.max(0, dailyTarget - today);

  return {
    today,
    yesterday,
    logs,
    weekly,
    streak: plant?.smokeFreeStreak ?? streak,
    dailyTarget,
    moneySaved: avoided * ((settings?.costPerCigaretteCents ?? 0) / 100),
    currencyCode: preferences.currencyCode,
    motivation: plan?.motivation?.trim() || null,
    hasPlan: plan != null,
    plant,
  };
}
