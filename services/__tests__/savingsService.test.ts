const mockReadSettingsHistory = jest.fn();
const mockReadDailyCounts = jest.fn();
const mockReadFirstLog = jest.fn();

jest.mock('@/db', () => ({
  readSmokingSettingsHistory: () => mockReadSettingsHistory(),
  readDailyCountsSince: (startMs: number) => mockReadDailyCounts(startMs),
  readFirstLogTimestamp: () => mockReadFirstLog(),
}));

import { getHistoryStartMs, getSavingsLedger } from '@/services/savingsService';

describe('getSavingsLedger', () => {
  beforeEach(() => {
    mockReadSettingsHistory.mockReset();
    mockReadDailyCounts.mockReset();
  });

  test('skips the log read when no baseline exists', async () => {
    mockReadSettingsHistory.mockResolvedValue([]);

    const ledger = await getSavingsLedger(new Date(2026, 0, 2));

    expect(ledger.trackingStartMs).toBeNull();
    expect(mockReadDailyCounts).not.toHaveBeenCalled();
  });

  test('reads logs from the first baseline and builds the ledger', async () => {
    const first = new Date(2026, 0, 1).getTime();
    mockReadSettingsHistory.mockResolvedValue([
      { id: 2, cigarettesPerDay: 4, costPerCigaretteCents: 200, createdAt: first + 1000 },
      { id: 1, cigarettesPerDay: 10, costPerCigaretteCents: 100, createdAt: first },
    ]);
    mockReadDailyCounts.mockResolvedValue({ '2026-01-01': 4 });

    const ledger = await getSavingsLedger(new Date(2026, 0, 2));

    expect(mockReadDailyCounts).toHaveBeenCalledWith(first);
    expect(ledger.baselinePerDay).toBe(10);
    expect(ledger.days[0]).toMatchObject({ smoked: 4, priceCents: 200, savedCents: 1200 });
  });
});

describe('getHistoryStartMs', () => {
  const ledgerStartingAt = (trackingStartMs: number | null) => ({
    trackingStartMs,
    baselinePerDay: 0,
    currentPriceCents: 0,
    days: [],
  });

  test('uses a backdated log that predates setup', async () => {
    mockReadFirstLog.mockResolvedValue(1000);
    await expect(getHistoryStartMs(ledgerStartingAt(5000))).resolves.toBe(1000);
  });

  test('uses setup when it comes first', async () => {
    mockReadFirstLog.mockResolvedValue(9000);
    await expect(getHistoryStartMs(ledgerStartingAt(5000))).resolves.toBe(5000);
  });

  test('is null with no baseline and no logs', async () => {
    mockReadFirstLog.mockResolvedValue(null);
    await expect(getHistoryStartMs(ledgerStartingAt(null))).resolves.toBeNull();
  });
});
