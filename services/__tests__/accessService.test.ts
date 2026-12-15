jest.mock('@/services/purchases', () => ({
  __esModule: true,
  default: { checkSubscriptionStatus: jest.fn() },
}));

import { buildAccess, resolveFeatureAccess } from '@/services/accessService';
import PurchaseService from '@/services/purchases';

const checkSubscriptionStatus =
  PurchaseService.checkSubscriptionStatus as jest.Mock;

describe('access tiers', () => {
  test('free locks every premium feature', () => {
    expect(buildAccess('free')).toEqual({
      tier: 'free',
      canViewFullExistingStats: false,
      canUseUnlimitedRescue: false,
      canViewAdvancedInsights: false,
      canExportReports: false,
    });
  });

  test('premium unlocks every premium feature', () => {
    expect(buildAccess('premium')).toEqual({
      tier: 'premium',
      canViewFullExistingStats: true,
      canUseUnlimitedRescue: true,
      canViewAdvancedInsights: true,
      canExportReports: true,
    });
  });

  test('resolves the tier from the RevenueCat entitlement only', async () => {
    checkSubscriptionStatus.mockResolvedValueOnce(true);
    await expect(resolveFeatureAccess()).resolves.toMatchObject({ tier: 'premium' });
    checkSubscriptionStatus.mockResolvedValueOnce(false);
    await expect(resolveFeatureAccess()).resolves.toMatchObject({ tier: 'free' });
  });
});
