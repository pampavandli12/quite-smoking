import { subscribeToDataChanges } from '@/services/dataEvents';
import {
  getUserPreferences,
  type MotionPreference,
} from '@/services/preferencesService';
import { AccessibilityInfo } from 'react-native';

type UiPreferences = {
  systemReduced: boolean;
  motionPreference: MotionPreference;
  hapticsEnabled: boolean;
};

// One copy for the whole app. Every animated component needs this, so reading it from
// the database per component would mean dozens of reads per screen.
let current: UiPreferences = {
  systemReduced: false,
  motionPreference: 'system',
  hapticsEnabled: true,
};
const listeners = new Set<() => void>();
let started = false;

function update(next: Partial<UiPreferences>) {
  current = { ...current, ...next };
  listeners.forEach((listener) => listener());
}

function loadSaved() {
  getUserPreferences()
    .then(({ motionPreference, hapticsEnabled }) =>
      update({ motionPreference, hapticsEnabled }),
    )
    .catch((error) => console.error('Error loading motion preference:', error));
}

function start() {
  if (started) return;
  started = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then((systemReduced) => update({ systemReduced }))
    .catch(() => undefined);
  AccessibilityInfo.addEventListener('reduceMotionChanged', (systemReduced) =>
    update({ systemReduced }),
  );
  subscribeToDataChanges((domain) => {
    if (domain === 'preferences') loadSaved();
  });
  loadSaved();
}

export function subscribeToUiPreferences(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getUiPreferences() {
  return current;
}
