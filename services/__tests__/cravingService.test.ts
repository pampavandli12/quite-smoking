jest.mock('@/db/client', () => ({
  dbGetFirstAsync: jest.fn(),
  dbTransactionAsync: jest.fn(),
}));

import { dbGetFirstAsync } from '@/db/client';
import {
  countAllRescueSessions,
  FREE_RESCUE_SESSION_LIMIT,
} from '@/services/cravingService';

const getFirst = dbGetFirstAsync as jest.Mock;

describe('countAllRescueSessions', () => {
  test('counts every Rescue session ever started, not just this week', async () => {
    getFirst.mockResolvedValueOnce({ count: 7 });
    await expect(countAllRescueSessions()).resolves.toBe(7);
    const [sql, params] = getFirst.mock.calls[0];
    expect(sql).toMatch(/SELECT COUNT\(\*\) AS count FROM craving_session$/m);
    expect(params).toBeUndefined();
  });

  test('treats a missing row as zero', async () => {
    getFirst.mockResolvedValueOnce(null);
    await expect(countAllRescueSessions()).resolves.toBe(0);
  });

  test('free users get three sessions', () => {
    expect(FREE_RESCUE_SESSION_LIMIT).toBe(3);
  });
});
