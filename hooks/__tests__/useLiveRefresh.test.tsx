import { emitDataChange } from '@/services/dataEvents';
import { AppState, type AppStateStatus } from 'react-native';
import { useLiveRefresh } from '../useLiveRefresh';

// Ships with jest-expo, without type declarations.
const { act, create } = jest.requireActual('react-test-renderer');

// A mounted screen counts as focused and an unmounted one as blurred.
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const refresh = jest.fn();

function Screen() {
  useLiveRefresh(refresh);
  return null;
}

describe('useLiveRefresh', () => {
  let changeAppState: (state: AppStateStatus) => void;
  const remove = jest.fn();
  let screen: { unmount: () => void };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      changeAppState = listener as typeof changeAppState;
      return { remove };
    });
    act(() => {
      screen = create(<Screen />);
    });
  });

  afterEach(() => {
    act(() => screen.unmount());
    jest.restoreAllMocks();
  });

  it('refreshes on focus, on resume and on data changes', () => {
    expect(refresh).toHaveBeenCalledTimes(1);

    changeAppState('background');
    expect(refresh).toHaveBeenCalledTimes(1);
    changeAppState('active');
    expect(refresh).toHaveBeenCalledTimes(2);

    emitDataChange('history');
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('stops listening when the screen loses focus', () => {
    act(() => screen.unmount());
    emitDataChange('history');

    expect(remove).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
