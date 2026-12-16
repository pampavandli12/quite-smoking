import { AppSymbol } from '@/components/AppSymbol';
import {
  ArtFrame,
  BreatheArt,
  GrowArt,
  LogArt,
  PrivateArt,
  TriggersArt,
  WelcomeArt,
} from '@/components/OnboardingArt';
import { useAppMotion } from '@/hooks/useAppMotion';
import { recordOnboardingShown } from '@/services/onboardingService';
import { designTokens, headingFont, type AppTheme } from '@/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { Button, Text, TouchableRipple, useTheme } from 'react-native-paper';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SLIDES = [
  {
    Art: WelcomeArt,
    title: 'Every good day helps you grow',
    text: 'A gentle companion to help you smoke less, save more and feel in control.',
  },
  {
    Art: LogArt,
    title: 'Log a cigarette in one tap',
    text: 'No judgement. Just an honest picture of your day, in a second. Even from your home screen widget.',
  },
  {
    Art: TriggersArt,
    title: 'Discover what makes you smoke',
    text: 'Tag each moment with a trigger and see your patterns, so you can plan for cravings before they hit.',
  },
  {
    Art: BreatheArt,
    title: 'Ride out every craving',
    text: 'When an urge hits, tap “I’m craving”. A few minutes of guided breathing helps it pass.',
  },
  {
    Art: GrowArt,
    title: 'Watch your plant and savings grow',
    text: 'Every good day grows your plant. Every cigarette you skip is money back in your pocket.',
  },
  {
    Art: PrivateArt,
    title: 'Private by design',
    text: 'Your history lives only on this phone. No account, no sign-up. Just you and your progress.',
  },
];
const LAST = SLIDES.length - 1;

function Dot({
  index,
  onPress,
  selected,
}: {
  index: number;
  onPress: () => void;
  selected: boolean;
}) {
  const theme = useTheme<AppTheme>();
  const { reduceMotion } = useAppMotion();
  const width = useSharedValue(selected ? 26 : 8);
  useEffect(() => {
    width.value = withTiming(selected ? 26 : 8, {
      duration: reduceMotion ? 0 : designTokens.motion.standard,
    });
  }, [reduceMotion, selected, width]);
  const animated = useAnimatedStyle(() => ({ width: width.value }));
  return (
    <Pressable
      accessibilityLabel={`Go to slide ${index + 1} of ${SLIDES.length}`}
      accessibilityRole='button'
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.dotTarget}
    >
      <Animated.View
        style={[
          styles.dot,
          {
            backgroundColor: selected
              ? theme.colors.primary
              : theme.dark
                ? theme.colors.surfaceVariant
                : '#C3CEC8',
          },
          animated,
        ]}
      />
    </Pressable>
  );
}

/** The welcome slides. `app/index.tsx` opens them once, before the first setup. */
export default function OnboardingScreen() {
  const theme = useTheme<AppTheme>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { reduceMotion } = useAppMotion();
  const pager = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  // Short phones get a smaller drawing and title, so the text fits without scrolling.
  const compact = height < 720;
  const artSize = Math.min(300, width - 72, height * (compact ? 0.29 : 0.36));

  // Recorded when shown, not when finished, so closing the app midway doesn't repeat them.
  useEffect(() => {
    void recordOnboardingShown();
  }, []);

  const goTo = (target: number) =>
    pager.current?.scrollTo({ x: target * width, animated: !reduceMotion });

  useEffect(() => {
    if (index === 0) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      pager.current?.scrollTo({ x: (index - 1) * width, animated: !reduceMotion });
      return true;
    });
    return () => subscription.remove();
  }, [index, reduceMotion, width]);

  const showSlide = (next: number) => {
    if (next === index || next < 0 || next > LAST) return;
    setIndex(next);
    AccessibilityInfo.announceForAccessibility(
      `${SLIDES[next].title}. ${SLIDES[next].text}`,
    );
  };

  return (
    <LinearGradient
      colors={[
        theme.dark ? theme.appColors.plantTop : '#DDF0E5',
        theme.colors.background,
      ]}
      locations={[0, 0.58]}
      style={styles.container}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brandIcon}>
          <AppSymbol color='#173F33' name='leaf' size={20} />
        </View>
        <Text maxFontSizeMultiplier={1.3} variant='titleMedium' style={styles.brand}>
          Quit Smoking
        </Text>
        {index < LAST ? (
          <TouchableRipple
            accessibilityRole='button'
            borderless
            onPress={() => goTo(LAST)}
            style={[
              styles.skip,
              {
                backgroundColor: theme.dark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : 'rgba(255, 255, 255, 0.7)',
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              variant='labelLarge'
              style={{ color: theme.colors.primary }}
            >
              Skip
            </Text>
          </TouchableRipple>
        ) : null}
      </View>

      <ScrollView
        horizontal
        onScroll={({ nativeEvent }) =>
          showSlide(Math.round(nativeEvent.contentOffset.x / width))
        }
        overScrollMode='never'
        pagingEnabled
        ref={pager}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        style={styles.pager}
      >
        {SLIDES.map(({ Art, title, text }, slide) => (
          <ScrollView
            // Only larger text or a very small screen makes a slide scroll.
            alwaysBounceVertical={false}
            contentContainerStyle={[
              styles.slide,
              { paddingTop: Math.max(8, (height - 640) * 0.18) },
            ]}
            importantForAccessibility={
              slide === index ? 'auto' : 'no-hide-descendants'
            }
            key={title}
            showsVerticalScrollIndicator={false}
            style={{ width }}
          >
            <ArtFrame size={artSize}>
              <Art active={slide === index} />
            </ArtFrame>
            <Text
              accessibilityRole='header'
              variant='headlineLarge'
              style={[styles.title, compact && styles.titleCompact]}
            >
              {title}
            </Text>
            <Text
              variant='bodyLarge'
              style={[styles.text, { color: theme.colors.onSurfaceVariant }]}
            >
              {text}
            </Text>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {SLIDES.map(({ title }, slide) => (
          <Dot
            index={slide}
            key={title}
            onPress={() => goTo(slide)}
            selected={slide === index}
          />
        ))}
      </View>

      <View
        style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
      >
        {index > 0 ? (
          <TouchableRipple
            accessibilityLabel='Previous slide'
            accessibilityRole='button'
            borderless
            onPress={() => goTo(index - 1)}
            style={[
              styles.back,
              {
                backgroundColor: theme.colors.elevation.level1,
                borderColor: theme.dark ? theme.colors.outlineVariant : '#C9D3CD',
              },
            ]}
          >
            <AppSymbol color={theme.colors.primary} name='chevron-left' size={26} />
          </TouchableRipple>
        ) : null}
        <Button
          contentStyle={styles.nextContent}
          labelStyle={styles.nextLabel}
          mode='contained'
          onPress={() =>
            index < LAST ? goTo(index + 1) : router.replace('/setup-smoking')
          }
          style={styles.next}
        >
          {index < LAST ? 'Next' : 'Plant my seed'}
        </Button>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 4,
    paddingLeft: 24,
    paddingRight: 16,
  },
  brandIcon: {
    alignItems: 'center',
    backgroundColor: '#9FE3B8',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    // Keeps the header as tall without Skip on the last slide.
    marginVertical: 6,
    width: 36,
  },
  brand: { flex: 1 },
  skip: {
    alignItems: 'center',
    borderRadius: 24,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
  },
  pager: { flex: 1 },
  slide: { alignItems: 'center', paddingBottom: 12, paddingHorizontal: 28 },
  title: {
    fontFamily: headingFont.extraBold,
    fontSize: 30,
    letterSpacing: -0.7,
    marginTop: 32,
    maxWidth: 420,
    textAlign: 'center',
  },
  titleCompact: { fontSize: 26, marginTop: 18 },
  text: { marginTop: 12, maxWidth: 400, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dotTarget: { alignItems: 'center', height: 48, justifyContent: 'center', width: 32 },
  dot: { borderRadius: 4, height: 8 },
  actions: { flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingTop: 8 },
  back: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1.5,
    justifyContent: 'center',
    width: 58,
  },
  next: { borderRadius: 18, flex: 1 },
  nextContent: { minHeight: 58 },
  nextLabel: { fontSize: 17 },
});
