import { readDailyCountsSince, readSmokingSettingsHistory } from '@/db';
import {
  buildSavingsLedger,
  toEpochMs,
  type SavingsLedger,
} from '@/utils/savings';

// Rejects if a read fails; callers decide whether to show an error or zero.
export async function getSavingsLedger(now = new Date()): Promise<SavingsLedger> {
  const settingsHistory = await readSmokingSettingsHistory();
  const startMs = settingsHistory
    .map((row) => toEpochMs(row.createdAt))
    .filter((value): value is number => value !== null)
    .reduce<number | null>(
      (min, value) => (min === null ? value : Math.min(min, value)),
      null,
    );
  const dailyCounts =
    startMs === null ? {} : await readDailyCountsSince(startMs);

  return buildSavingsLedger({ settingsHistory, dailyCounts, now });
}
