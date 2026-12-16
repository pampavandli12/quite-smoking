import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

const COLORS = ['#2A8A66', '#46A57C', '#7ECBA1', '#F0B544', '#F4B8C6', '#1E6350'];
const DURATION = 2600;

type Piece = {
  angle: number;
  color: string;
  leaf: boolean;
  size: number;
  speed: number;
  spin: number;
};

function createPieces(count: number): Piece[] {
  return Array.from({ length: count }, (_, index) => ({
    angle: Math.random() * Math.PI * 2,
    color: COLORS[index % COLORS.length],
    leaf: Math.random() < 0.7,
    size: 7 + Math.random() * 7,
    speed: 0.35 + Math.random() * 0.65,
    spin: (Math.random() - 0.5) * 1080,
  }));
}

function ConfettiPiece({
  piece,
  progress,
  reach,
}: {
  piece: Piece;
  progress: SharedValue<number>;
  reach: number;
}) {
  const style = useAnimatedStyle(() => {
    const time = progress.value;
    const spread = 1 - (1 - time) * (1 - time);
    return {
      opacity: time > 0.75 ? (1 - time) * 4 : 1,
      transform: [
        { translateX: Math.cos(piece.angle) * piece.speed * reach * spread },
        {
          translateY:
            Math.sin(piece.angle) * piece.speed * reach * 0.8 * spread -
            reach * 0.35 * spread +
            reach * 1.9 * time * time,
        },
        { rotate: `${piece.spin * time}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          backgroundColor: piece.color,
          borderRadius: piece.leaf ? piece.size : 1,
          height: piece.size * 0.55,
          width: piece.size,
        },
        style,
      ]}
    />
  );
}

/** One burst. Mount it to play; callers skip it when motion is reduced. */
export function Confetti({ count, top = '36%' }: { count: number; top?: `${number}%` }) {
  const { width } = useWindowDimensions();
  const [pieces] = useState(() => createPieces(count));
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, {
      duration: DURATION,
      easing: Easing.out(Easing.quad),
    });
  }, [progress]);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      pointerEvents='none'
      style={StyleSheet.absoluteFill}
    >
      <View style={[styles.origin, { top }]}>
        {pieces.map((piece, index) => (
          <ConfettiPiece
            key={index}
            piece={piece}
            progress={progress}
            reach={Math.min(width, 520) * 0.7}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { left: '50%', position: 'absolute' },
  piece: { position: 'absolute' },
});
