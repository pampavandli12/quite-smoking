import IntroScreen from '@/app/intro';
import { INTRO_SLIDES } from '@/components/intro/IntroSlides';
import { markIntroSeen } from '@/services/introService';
import { router } from 'expo-router';
import { BackHandler, Text } from 'react-native';

// Ships with jest-expo, without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('@/services/introService', () => ({
  markIntroSeen: jest.fn(() => Promise.resolve()),
}));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    cubicBezier: jest.fn(),
    useReducedMotion: () => false,
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

type Node = {
  props: Record<string, any>;
  findAll: (matches: (node: Node) => boolean) => Node[];
  findAllByType: (type: unknown) => Node[];
};

describe('IntroScreen', () => {
  let screen: { root: Node; unmount: () => void };
  let pressBack: () => boolean | null | undefined;

  const texts = () =>
    screen.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));
  const button = (label: string) =>
    screen.root
      .findAll((node) => node.props.accessibilityRole === 'button' && node.props.onPress)
      .find(
        (node) =>
          node.props.accessibilityLabel === label ||
          node.findAllByType(Text).some((text) => text.props.children === label),
      );
  const press = (label: string) =>
    act(async () => {
      button(label)?.props.onPress();
    });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      pressBack = handler;
      return { remove: jest.fn() };
    });
    act(() => {
      screen = create(<IntroScreen />);
    });
  });

  afterEach(() => act(() => screen.unmount()));

  it('walks through all six slides and then opens setup once', async () => {
    expect(INTRO_SLIDES).toHaveLength(6);
    for (const [position, slide] of INTRO_SLIDES.entries()) {
      expect(texts()).toContain(slide.title);
      if (position < INTRO_SLIDES.length - 1) await press('Next');
    }
    expect(markIntroSeen).not.toHaveBeenCalled();

    await act(async () => {
      const finish = button('Let’s begin')?.props.onPress;
      finish();
      finish();
    });
    expect(markIntroSeen).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith('/setup-smoking');
  });

  it('skips to the last slide without finishing', async () => {
    await press('Skip');

    expect(texts()).toContain('Private by design');
    expect(button('Skip')).toBeUndefined();
    expect(markIntroSeen).not.toHaveBeenCalled();
  });

  it('goes back with the button and the Android back key', async () => {
    expect(button('Previous slide')).toBeUndefined();
    expect(pressBack()).toBe(false);

    await press('Next');
    await press('Next');
    await press('Previous slide');
    expect(texts()).toContain(INTRO_SLIDES[1].title);

    act(() => {
      expect(pressBack()).toBe(true);
    });
    expect(texts()).toContain(INTRO_SLIDES[0].title);
  });
});
