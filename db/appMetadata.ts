import { dbGetAllAsync, dbTransactionAsync } from '@/db/client';

export async function getMetadataValues<K extends string>(
  keys: readonly K[],
): Promise<Partial<Record<K, string>>> {
  if (keys.length === 0) return {};
  const rows = await dbGetAllAsync<{ key: K; value: string }>(
    `SELECT key, value FROM app_metadata
     WHERE key IN (${keys.map(() => '?').join(', ')})`,
    [...keys],
  );
  const values: Partial<Record<K, string>> = {};
  for (const row of rows) values[row.key] = row.value;
  return values;
}

export function setMetadataValues(values: Record<string, string>) {
  const now = Date.now();
  return dbTransactionAsync(async (transaction) => {
    for (const [key, value] of Object.entries(values)) {
      await transaction.runAsync(
        `INSERT INTO app_metadata (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = excluded.updated_at`,
        [key, value, now],
      );
    }
  });
}
