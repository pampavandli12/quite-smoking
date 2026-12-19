import TriggerBottomSheet from '@/components/TriggerBottomSheet';
import { Text } from 'react-native';

// Ships with jest-expo, without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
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

describe('TriggerBottomSheet', () => {
  let sheet: { root: Node; unmount: () => void };
  const onSelect = jest.fn();
  const onPickDateTime = jest.fn();

  const texts = () =>
    sheet.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));
  const press = (label: string) =>
    act(async () => {
      const button = sheet.root
        .findAll((node) => node.props.accessibilityRole === 'button' && node.props.onPress)
        .find(
          (node) =>
            node.props.accessibilityLabel === label ||
            node.findAllByType(Text).some((text) => text.props.children === label),
        );
      if (!button) throw new Error(`No button labelled ${label}`);
      button.props.onPress();
    });

  beforeEach(() => {
    jest.clearAllMocks();
    act(() => {
      sheet = create(
        <TriggerBottomSheet
          visible
          onDismiss={jest.fn()}
          onPickDateTime={onPickDateTime}
          onSelect={onSelect}
        />,
      );
    });
  });

  afterEach(() => act(() => sheet.unmount()));

  it('asks when after a trigger and logs now with it', async () => {
    await press('Coffee');
    expect(onSelect).not.toHaveBeenCalled();
    expect(texts()).toContain('When did you smoke?');

    await press('Now');
    expect(onSelect).toHaveBeenCalledWith('coffee');
    expect(onPickDateTime).not.toHaveBeenCalled();
  });

  it('hands the trigger to the date and time picker', async () => {
    await press('Stress');
    await press('Pick date & time');
    expect(onPickDateTime).toHaveBeenCalledWith('stress');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('shows the when step after skipping, with no trigger', async () => {
    await press('Skip - no specific trigger');
    expect(texts()).toContain('When did you smoke?');

    await press('Now');
    expect(onSelect).toHaveBeenCalledWith(undefined);
  });

  it('goes back to the trigger grid', async () => {
    await press('Habit');
    await press('Back to triggers');
    expect(texts()).toContain("What's your trigger?");
    await press('Alcohol');
    await press('Now');
    expect(onSelect).toHaveBeenCalledWith('alcohol');
  });
});
