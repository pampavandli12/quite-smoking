import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';

const LAST_REQUEST_KEY = 'last_review_request_at';
const MIN_GAP_MS = 30 * 24 * 60 * 60 * 1000;
/** 3, 7 and 30 good days. */
const REVIEW_STAGES: readonly number[] = [2, 3, 6];

export function isReviewDue(
  stageId: number,
  lastRequestedAt: number | null,
  now: number,
) {
  if (!REVIEW_STAGES.includes(stageId)) return false;
  return lastRequestedAt === null || now - lastRequestedAt >= MIN_GAP_MS;
}

/** Google decides whether anything is shown. Failing here must never affect the app. */
export async function maybeRequestReview(stageId: number, now = Date.now()) {
  try {
    const values = await getMetadataValues([LAST_REQUEST_KEY]);
    const raw = values[LAST_REQUEST_KEY];
    if (!isReviewDue(stageId, raw == null ? null : Number(raw), now)) return;

    const StoreReview = await import('expo-store-review');
    if (!(await StoreReview.isAvailableAsync())) return;
    await setMetadataValues({ [LAST_REQUEST_KEY]: String(now) });
    await StoreReview.requestReview();
  } catch (error) {
    console.error('Unable to request a review:', error);
  }
}
