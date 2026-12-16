import {
  isRecurringPaywallDue,
  parsePaywallPlacement,
} from '@/utils/paywallSchedule';

const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m, d, h, min).getTime();

describe('isRecurringPaywallDue', () => {
  test('is due when the paywall was never shown', () => {
    expect(isRecurringPaywallDue(null, at(2026, 0, 5, 9))).toBe(true);
    expect(isRecurringPaywallDue(undefined, at(2026, 0, 5, 9))).toBe(true);
    expect(isRecurringPaywallDue(Number.NaN, at(2026, 0, 5, 9))).toBe(true);
  });

  test('is not due again on the same local day', () => {
    expect(
      isRecurringPaywallDue(at(2026, 0, 5, 0, 1), at(2026, 0, 5, 23, 59)),
    ).toBe(false);
  });

  test('is due on the next local day, even just after midnight', () => {
    expect(
      isRecurringPaywallDue(at(2026, 0, 5, 23, 59), at(2026, 0, 6, 0, 1)),
    ).toBe(true);
  });

  test('is due when the stored time is ahead of the clock', () => {
    expect(isRecurringPaywallDue(at(2026, 0, 7), at(2026, 0, 6))).toBe(true);
  });
});

describe('parsePaywallPlacement', () => {
  test('accepts known placements and falls back to feature', () => {
    expect(parsePaywallPlacement('onboarding')).toBe('onboarding');
    expect(parsePaywallPlacement('recurring')).toBe('recurring');
    expect(parsePaywallPlacement(undefined)).toBe('feature');
    expect(parsePaywallPlacement('nope')).toBe('feature');
  });
});
