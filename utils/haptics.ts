import { getUiPreferences } from '@/services/uiPreferences';
import * as Haptics from 'expo-haptics';

// Feedback is optional: it respects the Settings switch and never throws.
function play(feedback: () => Promise<void>) {
  if (!getUiPreferences().hapticsEnabled) return;
  feedback().catch(() => undefined);
}

export const haptics = {
  tap: () =>
    play(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => play(() => Haptics.selectionAsync()),
  success: () =>
    play(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
};
