import HomePage from '@/app/(tabs)/home';
import { deleteSmokingLog, logSmokingEvent } from '@/db';
import { emitDataChange } from '@/services/dataEvents';
import { Text } from 'react-native';

// Ships with jest-expo, without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

jest.mock('@/db', () => ({
  deleteSmokingLog: jest.fn(() => Promise.resolve({ success: true })),
  logSmokingEvent: jest.fn(() => Promise.resolve({ success: true, logId: 7 })),
}));
jest.mock('@/services/dataEvents', () => ({ emitDataChange: jest.fn() }));
jest.mock('@/services/homeSnapshotService', () => ({
  getHomeSnapshot: jest.fn(() =>
    Promise.resolve({
      today: 0,
      yesterday: 0,
      logs: [],
      weekly: [0, 0, 0, 0, 0, 0, 0],
      streak: 0,
      dailyTarget: 7,
      moneySaved: 0,
      lifetimeSavedCents: 0,
      currencyCode: 'USD',
    }),
  ),
}));
jest.mock('@/hooks/useLiveRefresh', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useLiveRefresh: (load: () => void) => {
      useEffect(() => {
        load();
      }, [load]);
    },
  };
});
jest.mock('@/hooks/useAppMotion', () => ({
  useAppMotion: () => ({ reduceMotion: false, preference: 'system' }),
}));
jest.mock('@/components/ui', () => {
  const { View } = jest.requireActual('react-native');
  const Box = ({ children }: { children?: unknown }) => <View>{children as never}</View>;
  return {
    AnimatedNumber: ({ value }: { value: number }) => value,
    MetricCard: () => null,
    PremiumCard: Box,
    ProgressRing: Box,
    ScreenContainer: Box,
    ScreenHeader: () => null,
    SectionHeader: () => null,
  };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const entering = { duration: () => entering };
  return {
    __esModule: true,
    default: { View },
    FadeInDown: entering,
    runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
    useAnimatedStyle: () => ({}),
    useSharedValue: (value: number) => ({ value }),
    withTiming: (value: number) => value,
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

type Node = {
  props: Record<string, any>;
  findAll: (matches: (node: Node) => boolean) => Node[];
  findAllByType: (type: unknown) => Node[];
};

const NOW = new Date(2026, 11, 19, 14, 30, 0, 0);
const log = logSmokingEvent as jest.Mock;

describe('Home logging flow', () => {
  let screen: { root: Node; unmount: () => void };

  const texts = () =>
    screen.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));
  const press = async (label: string) => {
    const target = screen.root
      .findAll(
        (node) =>
          typeof node.props.onPress === 'function' &&
          (node.props.accessibilityLabel === label ||
            node.findAllByType(Text).some(
              (text) => [text.props.children].flat().join('') === label,
            )),
      )
      .at(-1);
    if (!target) throw new Error(`No button labelled ${label}`);
    await act(async () => {
      await target.props.onPress();
    });
  };
  const dayLabel = (date: Date) =>
    date.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  beforeEach(async () => {
    jest.useFakeTimers({ now: NOW });
    jest.clearAllMocks();
    await act(async () => {
      screen = create(<HomePage />);
    });
  });

  afterEach(() => {
    act(() => screen.unmount());
    jest.useRealTimers();
  });

  it('logs now with the trigger exactly as before', async () => {
    await press('I smoked');
    await press('Coffee');
    expect(log).not.toHaveBeenCalled();

    await press('Now');
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(['coffee'], { timestamp: undefined });
    expect(emitDataChange).toHaveBeenCalledWith('history');
    expect(texts()).toContain('Recorded without judgment. Your plan continues.');
  });

  it('logs a skipped trigger now with no triggers', async () => {
    await press('I smoked');
    await press('Skip - no specific trigger');
    await press('Now');
    expect(log).toHaveBeenCalledWith([], { timestamp: undefined });
  });

  it('logs a picked past date and time and says when', async () => {
    await press('I smoked');
    await press('Stress');
    await press('Pick date & time');
    expect(texts()).not.toContain('Log cigarette');

    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await press(dayLabel(new Date(2026, 11, 18)));
    await press('Log cigarette');

    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(['stress'], {
      timestamp: new Date(2026, 11, 18, 14, 30).getTime(),
    });
    expect(emitDataChange).toHaveBeenCalledWith('history');
    expect(texts().some((text) => text.startsWith('Recorded for '))).toBe(true);
  });

  it('logs only once on a double tap', async () => {
    let finish: (value: unknown) => void = () => undefined;
    log.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    await press('I smoked');
    await press('Habit');
    await press('Pick date & time');
    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    const confirm = screen.root
      .findAll(
        (node) =>
          typeof node.props.onPress === 'function' &&
          node.findAllByType(Text).some((text) => text.props.children === 'Log cigarette'),
      )
      .at(-1)!;
    await act(async () => {
      confirm.props.onPress();
      confirm.props.onPress();
    });
    await act(async () => finish({ success: true, logId: 9 }));
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('logs nothing when the picker is cancelled', async () => {
    await press('I smoked');
    await press('Social');
    await press('Pick date & time');
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await press('Cancel');

    expect(log).not.toHaveBeenCalled();
    expect(deleteSmokingLog).not.toHaveBeenCalled();
  });

  it('undo still deletes the logged entry', async () => {
    await press('I smoked');
    await press('Alcohol');
    await press('Now');
    await press('Undo');

    expect(deleteSmokingLog).toHaveBeenCalledWith(7);
  });
});
