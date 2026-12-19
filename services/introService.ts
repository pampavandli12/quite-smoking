import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';

const INTRO_COMPLETED_KEY = 'intro_completed_at';

/**
 * Whether the first-launch intro was already finished. A failed read counts
 * as seen, so an error can never keep someone from reaching setup.
 */
export async function hasSeenIntro() {
  try {
    const values = await getMetadataValues([INTRO_COMPLETED_KEY]);
    return values[INTRO_COMPLETED_KEY] != null;
  } catch (error) {
    console.error('Unable to read intro state:', error);
    return true;
  }
}

/** Records that the intro was finished. Never throws. */
export async function markIntroSeen() {
  try {
    await setMetadataValues({ [INTRO_COMPLETED_KEY]: String(Date.now()) });
  } catch (error) {
    console.error('Unable to record intro completion:', error);
  }
}
