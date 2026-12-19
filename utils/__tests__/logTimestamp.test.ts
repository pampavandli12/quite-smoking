import {
  clampToNow,
  combineDateAndTime,
  isSameLocalDay,
  MIN_LOG_TIMESTAMP_MS,
  resolveLogTimestamp,
} from '@/utils/logTimestamp';

const NOW = new Date(2026, 11, 19, 14, 30).getTime();

describe('resolveLogTimestamp', () => {
  it('uses now when no timestamp is given', () => {
    expect(resolveLogTimestamp(undefined, NOW)).toBe(NOW);
  });

  it('keeps a past timestamp', () => {
    const yesterday = new Date(2026, 11, 18, 21, 40).getTime();
    expect(resolveLogTimestamp(yesterday, NOW)).toBe(yesterday);
  });

  it('accepts the earliest valid timestamp', () => {
    expect(resolveLogTimestamp(MIN_LOG_TIMESTAMP_MS, NOW)).toBe(
      MIN_LOG_TIMESTAMP_MS,
    );
  });

  it('clamps a future timestamp to now', () => {
    expect(resolveLogTimestamp(NOW + 60_000, NOW)).toBe(NOW);
  });

  it('rejects timestamps that cannot be stored', () => {
    expect(resolveLogTimestamp(MIN_LOG_TIMESTAMP_MS - 1, NOW)).toBeNull();
    expect(resolveLogTimestamp(Number.NaN, NOW)).toBeNull();
    expect(resolveLogTimestamp(Number.POSITIVE_INFINITY, NOW)).toBeNull();
  });
});

describe('combineDateAndTime', () => {
  it('puts the time on the given calendar day', () => {
    const result = combineDateAndTime(new Date(2026, 11, 18, 3, 15), 21, 40);
    expect(result).toEqual(new Date(2026, 11, 18, 21, 40, 0, 0));
  });
});

describe('clampToNow', () => {
  const now = new Date(NOW);

  it('pulls a later time today back to now', () => {
    expect(clampToNow(new Date(2026, 11, 19, 22, 0), now)).toEqual(now);
  });

  it('keeps an earlier time', () => {
    const earlier = new Date(2026, 11, 19, 9, 0);
    expect(clampToNow(earlier, now)).toBe(earlier);
  });
});

describe('isSameLocalDay', () => {
  it('compares calendar days', () => {
    expect(
      isSameLocalDay(new Date(2026, 11, 19, 0, 1), new Date(2026, 11, 19, 23, 59)),
    ).toBe(true);
    expect(
      isSameLocalDay(new Date(2026, 11, 18, 23, 59), new Date(2026, 11, 19, 0, 0)),
    ).toBe(false);
  });
});
