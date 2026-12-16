import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';

const SHOWN_KEY = 'onboarding_shown_at';

/**
 * Whether the welcome slides were already shown on this install. If that can't be read,
 * they count as seen: the slides must never stand between a user and the app.
 */
export async function hasSeenOnboarding() {
  try {
    const values = await getMetadataValues([SHOWN_KEY]);
    return values[SHOWN_KEY] != null;
  } catch (error) {
    console.error('Unable to read onboarding state:', error);
    return true;
  }
}

export async function recordOnboardingShown() {
  try {
    await setMetadataValues({ [SHOWN_KEY]: String(Date.now()) });
  } catch (error) {
    console.error('Unable to record onboarding view:', error);
  }
}
