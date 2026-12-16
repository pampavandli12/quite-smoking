import { getMetadataValues } from '@/db/appMetadata';
import PurchaseService from '@/services/purchases';
import { shouldShowRecurringPaywall } from '../paywallService';

jest.mock('@/db/appMetadata', () => ({
  getMetadataValues: jest.fn(),
  setMetadataValues: jest.fn(),
}));
jest.mock('react-native-purchases', () => ({ __esModule: true, default: {} }));

const NOW = new Date(2026, 11, 16, 12).getTime();
const customer = (active: object) => ({ entitlements: { active } }) as never;

describe('shouldShowRecurringPaywall', () => {
  beforeEach(() => {
    (getMetadataValues as jest.Mock).mockResolvedValue({});
    jest
      .spyOn(PurchaseService, 'getAvailability')
      .mockReturnValue({ available: true, reason: null });
  });

  it.each([
    ['shows for a free user', customer({}), true],
    [
      'never shows for a premium user',
      customer({ 'QuitSmoke Pro': { isActive: true } }),
      false,
    ],
    ['never shows when the premium check fails', null, false],
  ])('%s', async (_name, customerInfo, expected) => {
    jest.spyOn(PurchaseService, 'getCustomerInfo').mockResolvedValue(customerInfo);
    await expect(shouldShowRecurringPaywall(NOW)).resolves.toBe(expected);
  });
});
