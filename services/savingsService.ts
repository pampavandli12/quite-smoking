import {
  readDailyCountsSince,
  readFirstLogTimestamp,
  readSmokingSettingsHistory,
} from '@/db';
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

/**
 * When the user's history begins: the earlier of their first baseline and
 * their first log (logs can be backdated before setup). Null with neither.
 */
export async function getHistoryStartMs(
  ledger: SavingsLedger,
): Promise<number | null> {
  const firstLog = await readFirstLogTimestamp();
  const candidates = [ledger.trackingStartMs, firstLog].filter(
    (value): value is number => value !== null,
  );
  return candidates.length > 0 ? Math.min(...candidates) : null;
}
