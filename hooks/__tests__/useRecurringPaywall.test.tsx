import { AppState } from 'react-native';
import { setHomeMomentVisible } from '@/services/homeMoments';
import {
  RECURRING_PAYWALL_MIN_BACKGROUND_MS,
  useRecurringPaywall,
} from '../useRecurringPaywall';

// Installed without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  usePathname: () => '/home',
}));
const mockDue = jest.fn();
jest.mock('@/services/paywallService', () => ({
  shouldShowRecurringPaywall: () => mockDue(),
}));

function Probe() {
  useRecurringPaywall();
  return null;
}

async function resumeAfterLongBreak() {
  const listen = jest.spyOn(AppState, 'addEventListener');
  listen.mockReturnValue({ remove: jest.fn() } as never);
  await act(async () => {
    create(<Probe />);
  });
  const change = listen.mock.calls.at(-1)?.[1] as (state: string) => void;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000);
  change('background');
  clock.mockReturnValue(1_000 + RECURRING_PAYWALL_MIN_BACKGROUND_MS);
  await act(async () => change('active'));
  clock.mockRestore();
  listen.mockRestore();
}

describe('useRecurringPaywall', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockDue.mockResolvedValue(true);
    setHomeMomentVisible(false);
  });

  it('opens when due', async () => {
    await resumeAfterLongBreak();
    expect(mockPush).toHaveBeenCalledWith('/?paywall=true&placement=recurring');
  });

  it('never opens for a user who is not due, such as a premium customer', async () => {
    mockDue.mockResolvedValue(false);
    await resumeAfterLongBreak();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('never covers a celebration', async () => {
    setHomeMomentVisible(true);
    await resumeAfterLongBreak();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
