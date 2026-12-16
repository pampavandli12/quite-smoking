import {
  getUiPreferences,
  subscribeToUiPreferences,
} from '@/services/uiPreferences';
import { useSyncExternalStore } from 'react';

export function useAppMotion() {
  const { motionPreference, systemReduced } = useSyncExternalStore(
    subscribeToUiPreferences,
    getUiPreferences,
    getUiPreferences,
  );

  return {
    reduceMotion:
      motionPreference === 'reduced' ||
      (motionPreference === 'system' && systemReduced),
    preference: motionPreference,
  };
}
