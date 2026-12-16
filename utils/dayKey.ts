/** Local calendar day as 'YYYY-MM-DD'. Sorts and compares as text. */
export function toDayKey(value: number | Date): string {
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Local midnight at the start of the day. */
export function dayStart(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day).getTime();
}

// Moves by calendar day, so 23- and 25-hour days are handled.
export function addDays(key: string, amount: number): string {
  const [year, month, day] = key.split('-').map(Number);
  return toDayKey(new Date(year, month - 1, day + amount));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((dayStart(to) - dayStart(from)) / 86_400_000);
}
