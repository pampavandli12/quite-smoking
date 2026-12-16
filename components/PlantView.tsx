import { AppSymbol } from '@/components/AppSymbol';
import { useAppMotion } from '@/hooks/useAppMotion';
import type { AppTheme } from '@/theme';
import { treeSvg } from '@/utils/treeArt';
import { memo, useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

type PlantViewProps = {
  stage: number;
  size: number;
  thirsty?: boolean;
  /** Gentle idle sway. Turn off for small or off-screen plants. */
  sway?: boolean;
  /** Change this number to play the watering animation. */
  waterKey?: number;
  accessibilityLabel?: string;
};

const DROPS = [
  { x: 0.34, delay: 0 },
  { x: 0.5, delay: 240 },
  { x: 0.64, delay: 120 },
];

function Drop({ x, delay, size, color }: { x: number; delay: number; size: number; color: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: 800, easing: Easing.in(Easing.quad) }),
    );
  }, [delay, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value === 0 || progress.value === 1 ? 0 : 1,
    transform: [{ translateY: progress.value * size * 0.55 }],
  }));
  return (
    <Animated.View
      pointerEvents='none'
      style={[{ left: size * x, position: 'absolute', top: size * 0.06 }, style]}
    >
      <AppSymbol name='droplet' size={Math.max(12, size * 0.09)} color={color} />
    </Animated.View>
  );
}

function PlantViewComponent({
  stage,
  size,
  thirsty = false,
  sway = false,
  waterKey = 0,
  accessibilityLabel,
}: PlantViewProps) {
  const theme = useTheme<AppTheme>();
  const { reduceMotion } = useAppMotion();
  const angle = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!sway || reduceMotion) {
      cancelAnimation(angle);
      angle.value = withTiming(0, { duration: 120 });
      return;
    }
    const options = { duration: 2000, easing: Easing.inOut(Easing.sin) };
    angle.value = withRepeat(
      withSequence(withTiming(1.5, options), withTiming(-1.5, options)),
      -1,
      true,
    );
    return () => cancelAnimation(angle);
  }, [angle, reduceMotion, sway]);

  useEffect(() => {
    if (waterKey === 0 || reduceMotion) return;
    scale.value = withDelay(
      700,
      withSequence(withTiming(1.06, { duration: 180 }), withSpring(1, { damping: 9 })),
    );
  }, [reduceMotion, scale, waterKey]);

  const plantStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle.value}deg` }, { scale: scale.value }],
  }));

  // A new stage or state cross-fades with the old one. Shared values rather than
  // entering/exiting: opening a sheet mid-way left those stuck half transparent.
  const art = treeSvg({ stage, thirsty, dark: theme.dark, layer: 'plant' });
  const [layers, setLayers] = useState<{ current: string; previous: string | null }>({
    current: art,
    previous: null,
  });
  if (layers.current !== art) setLayers({ current: art, previous: layers.current });
  const fade = useSharedValue(1);

  useLayoutEffect(() => {
    if (!layers.previous) return;
    fade.value = 0;
    fade.value = withTiming(1, { duration: reduceMotion ? 0 : 600 });
  }, [fade, layers, reduceMotion]);

  const currentStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const previousStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.value }));

  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      style={{ height: size, width: size }}
    >
      <SvgXml
        xml={treeSvg({ stage, dark: theme.dark, layer: 'ground' })}
        width={size}
        height={size}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[StyleSheet.absoluteFill, styles.rooted, plantStyle]}>
        {layers.previous ? (
          <Animated.View style={[StyleSheet.absoluteFill, previousStyle]}>
            <SvgXml xml={layers.previous} width={size} height={size} />
          </Animated.View>
        ) : null}
        <Animated.View style={currentStyle}>
          <SvgXml xml={layers.current} width={size} height={size} />
        </Animated.View>
      </Animated.View>
      {waterKey > 0 && !reduceMotion
        ? DROPS.map((drop) => (
            <Drop
              key={`${waterKey}-${drop.x}`}
              {...drop}
              color={theme.appColors.water}
              size={size}
            />
          ))
        : null}
    </View>
  );
}

export const PlantView = memo(PlantViewComponent);

const styles = StyleSheet.create({
  rooted: { transformOrigin: '50% 90%' },
});
