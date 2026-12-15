import {
  getFreeTrialLabel,
  getYearlySavingsPercent,
  getYearlySmokingCostCents,
} from '@/utils/paywallOffer';

describe('getFreeTrialLabel', () => {
  test('reads the Google Play free phase', () => {
    expect(
      getFreeTrialLabel({
        price: 30,
        defaultOption: { freePhase: { billingPeriod: { unit: 'DAY', value: 7 } } },
      }),
    ).toBe('7-day');
    expect(
      getFreeTrialLabel({
        price: 30,
        defaultOption: { freePhase: { billingPeriod: { unit: 'WEEK', value: 1 } } },
      }),
    ).toBe('7-day');
    expect(
      getFreeTrialLabel({
        price: 30,
        defaultOption: { freePhase: { billingPeriod: { unit: 'MONTH', value: 1 } } },
      }),
    ).toBe('1-month');
  });

  test('reads a zero-priced App Store intro offer', () => {
    expect(
      getFreeTrialLabel({
        price: 30,
        introPrice: { price: 0, cycles: 1, periodUnit: 'DAY', periodNumberOfUnits: 3 },
      }),
    ).toBe('3-day');
  });

  test('returns null without a free trial', () => {
    expect(getFreeTrialLabel(null)).toBeNull();
    expect(getFreeTrialLabel({ price: 30, defaultOption: { freePhase: null } })).toBeNull();
    expect(
      getFreeTrialLabel({
        price: 30,
        introPrice: { price: 1, cycles: 1, periodUnit: 'MONTH', periodNumberOfUnits: 1 },
      }),
    ).toBeNull();
  });
});

describe('getYearlySavingsPercent', () => {
  test('compares yearly with twelve monthly payments', () => {
    expect(getYearlySavingsPercent(60, 10)).toBe(50);
    expect(getYearlySavingsPercent(119.99, 14.99)).toBe(33);
  });

  test('hides tiny or invalid savings', () => {
    expect(getYearlySavingsPercent(118, 10)).toBeNull();
    expect(getYearlySavingsPercent(null, 10)).toBeNull();
    expect(getYearlySavingsPercent(60, 0)).toBeNull();
  });
});

describe('getYearlySmokingCostCents', () => {
  test('multiplies the daily baseline across a year', () => {
    expect(getYearlySmokingCostCents(10, 50)).toBe(182500);
    expect(getYearlySmokingCostCents(0, 50)).toBe(0);
  });
});
