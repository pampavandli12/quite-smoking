import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';
import PurchaseService, {
  hasActivePremiumEntitlement,
} from '@/services/purchases';
import {
  isRecurringPaywallDue,
  type PaywallPlacement,
} from '@/utils/paywallSchedule';
import Constants from 'expo-constants';

const LAST_SHOWN_KEY = 'paywall_last_shown_at';
const ONBOARDING_SHOWN_KEY = 'paywall_onboarding_shown_at';

export function isPaywallBypassed() {
  return Constants.expoConfig?.extra?.PAYWALL_BYPASS === 'true';
}

export async function recordPaywallShown(placement: PaywallPlacement) {
  try {
    const now = String(Date.now());
    await setMetadataValues(
      placement === 'onboarding'
        ? { [LAST_SHOWN_KEY]: now, [ONBOARDING_SHOWN_KEY]: now }
        : { [LAST_SHOWN_KEY]: now },
    );
  } catch (error) {
    console.error('Unable to record paywall view:', error);
  }
}

export async function hasSeenOnboardingPaywall() {
  try {
    const values = await getMetadataValues([ONBOARDING_SHOWN_KEY]);
    return values[ONBOARDING_SHOWN_KEY] != null;
  } catch (error) {
    console.error('Unable to read onboarding paywall state:', error);
    return true;
  }
}

/**
 * Whether the automatic (recurring) paywall should be shown now. Never for
 * premium users, when purchases are unavailable, or when bypassed. A failed
 * status check returns null and also means no: the user may be a subscriber.
 */
export async function shouldShowRecurringPaywall(now = Date.now()) {
  if (isPaywallBypassed()) return false;
  if (!PurchaseService.getAvailability().available) return false;
  try {
    const values = await getMetadataValues([LAST_SHOWN_KEY]);
    const raw = values[LAST_SHOWN_KEY];
    if (!isRecurringPaywallDue(raw == null ? null : Number(raw), now)) {
      return false;
    }
    const customerInfo = await PurchaseService.getCustomerInfo();
    return customerInfo !== null && !hasActivePremiumEntitlement(customerInfo);
  } catch (error) {
    console.error('Unable to decide recurring paywall:', error);
    return false;
  }
}
