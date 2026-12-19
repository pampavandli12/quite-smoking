import { cubicBezier, type CSSAnimationKeyframes } from 'react-native-reanimated';

/** Delays differ per element, so `IntroMotion` takes them separately. */
export type IntroAnimation = {
  animationName: CSSAnimationKeyframes;
  animationDuration: string;
  animationTimingFunction:
    | 'ease'
    | 'ease-in-out'
    | 'ease-out'
    | ReturnType<typeof cubicBezier>;
  animationFillMode?: 'both';
  animationIterationCount?: 'infinite';
};

// One-to-one ports of the keyframes in the onboarding design.

export const fadeUp: IntroAnimation = {
  animationName: {
    from: { opacity: 0, transform: [{ translateY: 18 }] },
    to: { opacity: 1, transform: [{ translateY: 0 }] },
  },
  animationDuration: '0.6s',
  animationTimingFunction: 'ease',
  animationFillMode: 'both',
};

export const pop: IntroAnimation = {
  animationName: {
    from: { opacity: 0, transform: [{ scale: 0.3 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  },
  animationDuration: '0.55s',
  animationTimingFunction: cubicBezier(0.3, 1.5, 0.5, 1),
  animationFillMode: 'both',
};

export const floaty: IntroAnimation = {
  animationName: {
    '0%, 100%': { transform: [{ translateY: 0 }] },
    '50%': { transform: [{ translateY: -8 }] },
  },
  animationDuration: '4s',
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
};

/** Pair with `transformOrigin: '50% 20%'`. */
export const breathe: IntroAnimation = {
  animationName: {
    '0%, 100%': { transform: [{ scale: 0.96 }] },
    '50%': { transform: [{ scale: 1.05 }] },
  },
  animationDuration: '5s',
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
};

export const ring: IntroAnimation = {
  animationName: {
    '0%, 100%': { opacity: 0.9, transform: [{ scale: 0.78 }] },
    '50%': { opacity: 1, transform: [{ scale: 1.06 }] },
  },
  animationDuration: '8s',
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
};

export const rise: IntroAnimation = {
  animationName: {
    '0%': { opacity: 0, transform: [{ translateY: 0 }] },
    // The design leaves the movement out of this step, so it keeps rising.
    '20%': { opacity: 0.9 },
    '100%': { opacity: 0, transform: [{ translateY: -90 }] },
  },
  animationDuration: '3.6s',
  animationTimingFunction: 'ease-out',
  animationIterationCount: 'infinite',
};

export const tap: IntroAnimation = {
  animationName: {
    '0%, 62%, 100%': { transform: [{ scale: 1 }] },
    '70%': { transform: [{ scale: 0.94 }] },
  },
  animationDuration: '2.6s',
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
};

export const ripple: IntroAnimation = {
  animationName: {
    '0%, 62%': { opacity: 0, transform: [{ scale: 0.4 }] },
    '70%': { opacity: 0.6 },
    '100%': { opacity: 0, transform: [{ scale: 1.7 }] },
  },
  animationDuration: '2.6s',
  animationTimingFunction: 'ease-out',
  animationIterationCount: 'infinite',
};

export const heal: IntroAnimation = {
  animationName: {
    '0%, 15%': { opacity: 0 },
    '100%': { opacity: 1 },
  },
  animationDuration: '2.6s',
  animationTimingFunction: 'ease-out',
  animationFillMode: 'both',
};

export const smoke: IntroAnimation = {
  animationName: {
    from: { opacity: 0.7, transform: [{ translateY: 0 }, { scale: 1 }] },
    to: { opacity: 0, transform: [{ translateY: -50 }, { scale: 1.4 }] },
  },
  animationDuration: '2.2s',
  animationTimingFunction: 'ease-out',
  animationFillMode: 'both',
};

export const fill: IntroAnimation = {
  animationName: {
    from: { width: '0%' },
    to: { width: '100%' },
  },
  animationDuration: '0.6s',
  animationTimingFunction: 'ease-out',
  animationFillMode: 'both',
};
