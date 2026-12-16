import PurchaseService from '@/services/purchases';
import type { AccessTier, FeatureAccess } from '@/services/types';

export function buildAccess(tier: AccessTier): FeatureAccess {
  const premium = tier === 'premium';
  return {
    tier,
    canViewFullExistingStats: premium,
    canUseUnlimitedRescue: premium,
    canViewAdvancedInsights: premium,
    canExportReports: premium,
  };
}

export async function resolveFeatureAccess(): Promise<FeatureAccess> {
  const premium = await PurchaseService.checkSubscriptionStatus();
  return buildAccess(premium ? 'premium' : 'free');
}
