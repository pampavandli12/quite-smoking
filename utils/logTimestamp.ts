// Oldest timestamp a smoking log may carry. Matches the floor used by the
// queries in db/queries.ts (MIN_VALID_TIMESTAMP_MS).
export const MIN_LOG_TIMESTAMP_MS = new Date('2000-01-01T00:00:00.000Z').getTime();

/**
 * Validates a timestamp for a new smoking log. Returns `null` for values that
 * can't be stored (non-finite or before 2000); clamps future values to `now`.
 */
export function resolveLogTimestamp(
  input: number | undefined,
  now: number = Date.now(),
): number | null {
  if (input === undefined) return now;
  if (!Number.isFinite(input) || input < MIN_LOG_TIMESTAMP_MS) return null;
  return Math.min(Math.trunc(input), now);
}

/** Returns a new Date on `day`'s calendar date at the given local time. */
export function combineDateAndTime(day: Date, hours: number, minutes: number) {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours,
    minutes,
    0,
    0,
  );
}

/** Returns `date`, or `now` when `date` is in the future. */
export function clampToNow(date: Date, now: Date = new Date()) {
  return date.getTime() > now.getTime() ? new Date(now) : date;
}

export function isSameLocalDay(first: Date, second: Date) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}
