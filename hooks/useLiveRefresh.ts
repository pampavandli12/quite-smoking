import { subscribeToDataChanges } from '@/services/dataEvents';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useCallback } from 'react';
import { AppState } from 'react-native';

// Keeps a focused screen in step with the database. Focus alone is not enough: it does
// not fire when the app returns from the background, so entries logged from a widget (or
// a new day) would stay invisible. `refresh` must be stable (wrap it in useCallback).
export function useLiveRefresh(refresh: () => unknown) {
  useFocusEffect(
    useCallback(() => {
      void refresh();

      const appState = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refresh();
      });
      const unsubscribe = subscribeToDataChanges(() => void refresh());

      return () => {
        appState.remove();
        unsubscribe();
      };
    }, [refresh]),
  );
}
