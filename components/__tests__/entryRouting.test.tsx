import type { ComponentType } from 'react';

// Ships with jest-expo, without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

const mockReact = jest.requireActual('react');
const mockReplace = jest.fn();
const mockGetSmokingSettings = jest.fn();
const mockHasSeenIntro = jest.fn();
const mockShouldShowRecurringPaywall = jest.fn();
let mockBypassed = false;

jest.mock('expo-router', () => ({
  router: { replace: mockReplace, back: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/db/queries', () => ({
  getSmokingSettings: mockGetSmokingSettings,
  getWeeklyBreakdown: jest.fn(() => Promise.resolve([])),
}));
jest.mock('@/services/introService', () => ({ hasSeenIntro: mockHasSeenIntro }));
jest.mock('@/services/paywallService', () => ({
  isPaywallBypassed: () => mockBypassed,
  recordPaywallShown: jest.fn(),
  shouldShowRecurringPaywall: mockShouldShowRecurringPaywall,
}));
jest.mock('@/services/preferencesService', () => ({ getUserPreferences: jest.fn() }));
jest.mock('@/services/purchases', () => ({
  __esModule: true,
  default: {},
  hasActivePremiumEntitlement: jest.fn(),
}));
jest.mock('@/components/ui', () => ({}));
jest.mock('@/components/AppSymbol', () => ({ AppSymbol: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const SETTINGS = { cigarettesPerDay: 10, costPerCigaretteCents: 1500 };

/** Opens the app at `/` and returns where it was sent. */
async function openApp({
  settings,
  seenIntro = false,
  bypassed = false,
}: {
  settings: typeof SETTINGS | null;
  seenIntro?: boolean;
  bypassed?: boolean;
}) {
  mockGetSmokingSettings.mockResolvedValue(settings);
  mockHasSeenIntro.mockResolvedValue(seenIntro);
  mockShouldShowRecurringPaywall.mockResolvedValue(false);
  mockBypassed = bypassed;

  let Entry: ComponentType | undefined;
  // The bypass flag is read once, when the route module loads.
  jest.isolateModules(() => {
    jest.doMock('react', () => mockReact);
    Entry = jest.requireActual('@/app/index').default;
  });
  const Screen = Entry as ComponentType;
  let screen: { unmount: () => void } | undefined;
  await act(async () => {
    screen = create(<Screen />);
  });
  await act(async () => screen?.unmount());
  expect(mockReplace).toHaveBeenCalledTimes(1);
  return mockReplace.mock.calls[0][0];
}

describe('entry routing', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the intro first on a fresh install', async () => {
    await expect(openApp({ settings: null })).resolves.toBe('/intro');
  });

  it('goes to setup once the intro was finished', async () => {
    await expect(openApp({ settings: null, seenIntro: true })).resolves.toBe(
      '/setup-smoking',
    );
  });

  it('never shows the intro to someone who already has a baseline', async () => {
    await expect(openApp({ settings: SETTINGS })).resolves.toBe('/(tabs)/home');
    expect(mockHasSeenIntro).not.toHaveBeenCalled();
  });

  it('skips only the paywall in bypass mode', async () => {
    await expect(openApp({ settings: null, bypassed: true })).resolves.toBe('/intro');
    mockReplace.mockClear();
    await expect(openApp({ settings: SETTINGS, bypassed: true })).resolves.toBe(
      '/(tabs)/home',
    );
    expect(mockShouldShowRecurringPaywall).not.toHaveBeenCalled();
  });
});
