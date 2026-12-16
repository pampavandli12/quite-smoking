import Entry from '@/app/index';
import { getSmokingSettings } from '@/db/queries';
import { hasSeenOnboarding } from '@/services/onboardingService';
import { isPaywallBypassed } from '@/services/paywallService';

// Installed without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { replace: (...args: unknown[]) => mockReplace(...args) },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/db/queries', () => ({ getSmokingSettings: jest.fn() }));
jest.mock('@/services/onboardingService', () => ({ hasSeenOnboarding: jest.fn() }));
jest.mock('@/services/paywallService', () => ({
  isPaywallBypassed: jest.fn(() => false),
  recordPaywallShown: jest.fn(),
  shouldShowRecurringPaywall: jest.fn(async () => false),
}));
jest.mock('@/services/plantService', () => ({ getPlantName: jest.fn() }));
jest.mock('@/services/preferencesService', () => ({ getUserPreferences: jest.fn() }));
jest.mock('@/services/purchases', () => ({ __esModule: true, default: {} }));
jest.mock('@/components/PlantView', () => ({ PlantView: () => null }));
jest.mock('@/components/ui', () => ({ Appear: () => null, PremiumCard: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const BASELINE = { cigarettesPerDay: 8, costPerCigaretteCents: 1800 };

async function launch(settings: object | null, seen: boolean, bypass = false) {
  mockReplace.mockClear();
  (getSmokingSettings as jest.Mock).mockResolvedValue(settings);
  (hasSeenOnboarding as jest.Mock).mockResolvedValue(seen);
  (isPaywallBypassed as jest.Mock).mockReturnValue(bypass);
  await act(async () => {
    create(<Entry />);
  });
  return mockReplace.mock.calls;
}

describe('first screen', () => {
  it.each([
    ['a new install sees the welcome slides', null, false, false, '/onboarding'],
    ['the slides are not repeated before setup', null, true, false, '/setup-smoking'],
    ['an existing user never sees them', BASELINE, false, false, '/(tabs)/home'],
    ['the bypass skips only the paywall', null, false, true, '/onboarding'],
    ['the bypass opens Home after setup', BASELINE, true, true, '/(tabs)/home'],
  ])('%s', async (_name, settings, seen, bypass, route) => {
    expect(await launch(settings, seen, bypass)).toEqual([[route]]);
  });
});
