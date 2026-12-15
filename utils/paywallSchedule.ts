export type PaywallPlacement = 'onboarding' | 'recurring' | 'feature' | 'settings';

export const PAYWALL_PLACEMENTS: readonly PaywallPlacement[] = [
  'onboarding',
  'recurring',
  'feature',
  'settings',
];

export function parsePaywallPlacement(value: unknown): PaywallPlacement {
  return PAYWALL_PLACEMENTS.includes(value as PaywallPlacement)
    ? (value as PaywallPlacement)
    : 'feature';
}

function localDayKey(time: number) {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * The recurring paywall shows at most once per local calendar day. Any
 * paywall view that day (onboarding, feature gate, settings) counts.
 */
export function isRecurringPaywallDue(
  lastShownAt: number | null | undefined,
  now: number,
): boolean {
  if (lastShownAt == null || !Number.isFinite(lastShownAt)) return true;
  // A time ahead of the clock means the clock moved back; don't stall forever.
  if (lastShownAt > now) return true;
  return localDayKey(lastShownAt) !== localDayKey(now);
}
