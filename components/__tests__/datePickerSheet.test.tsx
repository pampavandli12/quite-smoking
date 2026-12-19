import DatePickerSheet from '@/components/DatePickerSheet';
import { Text } from 'react-native';

// Ships with jest-expo, without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

jest.mock('@/hooks/useAppMotion', () => ({
  useAppMotion: () => ({ reduceMotion: false, preference: 'system' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

type Node = {
  props: Record<string, any>;
  findAll: (matches: (node: Node) => boolean) => Node[];
  findAllByType: (type: unknown) => Node[];
};

const NOW = new Date(2026, 11, 19, 14, 30, 0, 0);

describe('DatePickerSheet', () => {
  let sheet: { root: Node; unmount: () => void };
  const onConfirm = jest.fn();

  const texts = () =>
    sheet.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));
  const buttons = (label: string) =>
    sheet.root.findAll(
      (node) =>
        typeof node.props.onPress === 'function' &&
        (node.props.accessibilityLabel === label ||
          node.findAllByType(Text).some((text) => text.props.children === label)),
    );
  const button = (label: string) => {
    const [found] = buttons(label);
    if (!found) throw new Error(`No button labelled ${label}`);
    return found;
  };
  const press = (label: string) => act(() => button(label).props.onPress());
  const isDisabled = (label: string) =>
    buttons(label).some(
      (node) => node.props.disabled === true || node.props.accessibilityState?.disabled,
    );
  const dayLabel = (date: Date) =>
    date.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  beforeEach(() => {
    jest.clearAllMocks();
  });
  afterEach(() => act(() => sheet.unmount()));

  describe('date only (Plan quit date)', () => {
    beforeEach(() => {
      act(() => {
        sheet = create(
          <DatePickerSheet
            maximumDate={new Date(2027, 11, 19)}
            minimumDate={new Date(2026, 11, 20)}
            onConfirm={onConfirm}
            onDismiss={jest.fn()}
            value={new Date(2026, 11, 26, 9, 45)}
            visible
          />,
        );
      });
    });

    it('keeps the original copy and has no time row', () => {
      expect(texts()).toEqual(
        expect.arrayContaining([
          'Choose your quit date',
          'Pick a future date that feels meaningful and realistic.',
          'Selected date',
          'Use this date',
        ]),
      );
      expect(buttons('Increase hour')).toEqual([]);
    });

    it('confirms the start of the chosen day', () => {
      press('Use this date');
      expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 26));
    });

    it('still blocks days before the minimum', () => {
      expect(isDisabled(dayLabel(new Date(2026, 11, 19)))).toBe(true);
      expect(isDisabled(dayLabel(new Date(2026, 11, 22)))).toBe(false);
    });
  });

  describe('with time (backdated log)', () => {
    beforeEach(() => {
      act(() => {
        sheet = create(
          <DatePickerSheet
            withTime
            confirmLabel='Log cigarette'
            maximumDate={NOW}
            minimumDate={new Date(2000, 0, 1)}
            onConfirm={onConfirm}
            onDismiss={jest.fn()}
            title='When did you smoke?'
            value={NOW}
            visible
          />,
        );
      });
    });

    it('starts at now and cannot go into the future', () => {
      expect(texts()).toContain('When did you smoke?');
      expect(isDisabled('Increase hour')).toBe(true);
      expect(isDisabled('Increase minute')).toBe(true);
      expect(isDisabled(dayLabel(new Date(2026, 11, 20)))).toBe(true);

      press('Log cigarette');
      expect(onConfirm).toHaveBeenCalledWith(NOW);
    });

    it('logs an earlier time on a past day', () => {
      press(dayLabel(new Date(2026, 11, 18)));
      press('Increase hour'); // 3:30 PM yesterday is allowed
      press('Decrease minute');

      press('Log cigarette');
      expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 18, 15, 29));
    });

    it('pulls the time back to now when moving from a past day to today', () => {
      press(dayLabel(new Date(2026, 11, 18)));
      for (let step = 0; step < 5; step += 1) press('Increase hour'); // 7:30 PM
      press(dayLabel(NOW));

      press('Log cigarette');
      expect(onConfirm).toHaveBeenCalledWith(NOW);
    });

    it('switches AM and PM on a past day', () => {
      press(dayLabel(new Date(2026, 11, 17)));
      press('AM');

      press('Log cigarette');
      expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 17, 2, 30));
    });
  });
});
