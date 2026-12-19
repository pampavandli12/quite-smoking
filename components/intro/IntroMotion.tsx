import type { IntroAnimation } from '@/components/intro/introAnimations';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

type IntroMotionProps = {
  animation: IntroAnimation;
  /** CSS-style delay, e.g. `'0.2s'`. */
  delay?: string;
  /** Leave out elements that only make sense while moving, such as smoke. */
  hideWhenReduced?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * Plays an intro animation, or shows the resting state when the system asks
 * for reduced motion. The intro runs before any in-app motion preference can
 * exist, so the system setting is the only one that applies.
 */
export function IntroMotion({
  animation,
  delay,
  hideWhenReduced = false,
  style,
  children,
}: IntroMotionProps) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion && hideWhenReduced) return null;
  // Reanimated reads CSS animation props from styles; React Native's own style
  // types don't know them.
  const motionStyle = (
    reduceMotion ? null : { ...animation, animationDelay: delay ?? '0s' }
  ) as StyleProp<ViewStyle>;
  // Animations can attach a frame after the first paint. Entrances start from
  // their first keyframe so the finished state never flashes before they play.
  const startStyle = (
    !reduceMotion && animation.animationFillMode === 'both'
      ? Object.values(animation.animationName)[0]
      : null
  ) as StyleProp<ViewStyle>;
  return (
    <Animated.View style={[style, startStyle, motionStyle]}>
      {children}
    </Animated.View>
  );
}
