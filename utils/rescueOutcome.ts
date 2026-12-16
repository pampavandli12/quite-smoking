import type { CravingOutcome } from '@/services/types';

export type RescueAnswer = 'gone' | 'much_weaker' | 'bit_weaker' | 'same' | 'smoked';

/** Maps the check-in answer to the outcomes and 1-10 intensity the app already stores. */
export function resolveRescueAnswer(
  answer: RescueAnswer,
  intensityBefore: number,
): { outcome: CravingOutcome; intensityAfter: number } {
  const clamp = (value: number) => Math.max(1, Math.min(10, Math.round(value)));
  switch (answer) {
    case 'gone':
      return { outcome: 'resisted', intensityAfter: 1 };
    case 'much_weaker':
      return { outcome: 'resisted', intensityAfter: clamp(intensityBefore * 0.3) };
    case 'bit_weaker':
      return { outcome: 'delayed', intensityAfter: clamp(intensityBefore - 2) };
    case 'same':
      return { outcome: 'delayed', intensityAfter: clamp(intensityBefore) };
    case 'smoked':
      return { outcome: 'smoked', intensityAfter: clamp(intensityBefore - 2) };
  }
}
