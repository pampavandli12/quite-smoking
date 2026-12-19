import { fadeUp, fill } from '@/components/intro/introAnimations';
import { IntroMotion } from '@/components/intro/IntroMotion';
import {
  ART_HEIGHT,
  ART_WIDTH,
  INTRO_SLIDES,
} from '@/components/intro/IntroSlides';
import { markIntroSeen } from '@/services/introService';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import Svg, {
  Defs,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

// The design's canvas. Positions below are measured on it.
const DESIGN_WIDTH = 390;
const DESIGN_HEIGHT = 844;
const LAST_SLIDE = INTRO_SLIDES.length - 1;
// Keeps very large system text from pushing copy into the buttons.
const MAX_FONT_SCALE = 1.2;
const BUTTON_HEIGHT = 58;

function Background() {
  return (
    <Svg height='100%' style={StyleSheet.absoluteFill} width='100%'>
      <Defs>
        <RadialGradient cx='50%' cy='28%' id='background' rx='120%' ry='70%'>
          <Stop offset={0} stopColor='#2E8A68' />
          <Stop offset={0.45} stopColor='#1A4D3D' />
          <Stop offset={1} stopColor='#0F2E25' />
        </RadialGradient>
      </Defs>
      <Rect fill='url(#background)' height='100%' width='100%' />
    </Svg>
  );
}

/** First-launch introduction, shown once before the baseline setup. */
export default function IntroScreen() {
  const frame = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const finishing = useRef(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (index === 0) return false;
        setIndex(index - 1);
        return true;
      },
    );
    return () => subscription.remove();
  }, [index]);

  const next = async () => {
    if (index < LAST_SLIDE) {
      setIndex(index + 1);
      return;
    }
    if (finishing.current) return;
    finishing.current = true;
    await markIntroSeen();
    router.replace('/setup-smoking');
  };

  const vertical = frame.height / DESIGN_HEIGHT;
  const artScale = Math.min(frame.width / DESIGN_WIDTH, vertical);
  // Applied by hand with font scaling off: on Android, maxFontSizeMultiplier
  // limits the font size but not the line height.
  const textScale =
    Math.min(Math.max(artScale, 0.85), 1.3) *
    Math.min(fontScale, MAX_FONT_SCALE);
  const headerTop = Math.max(52 * vertical, insets.top + 8);
  const artTop = Math.max(138 * vertical, headerTop + 62);
  const footerBottom = Math.max(44 * vertical, insets.bottom + 16);
  const { title, body, Art } = INTRO_SLIDES[index];

  return (
    <View style={styles.screen}>
      <StatusBar style='light' />
      <Background />
      <View
        accessibilityLabel={`Slide ${index + 1} of ${INTRO_SLIDES.length}`}
        accessibilityRole='progressbar'
        accessible
        style={[styles.progress, { top: headerTop }]}
      >
        {INTRO_SLIDES.map((slide, position) => (
          <View key={slide.title} style={styles.track}>
            {position < index && <View style={styles.filled} />}
            {position === index && (
              <IntroMotion animation={fill} style={styles.filled} />
            )}
          </View>
        ))}
      </View>

      <View style={[styles.brand, { top: headerTop + 20 }]}>
        <View style={styles.brandIcon}>
          <Svg fill='none' height={18} viewBox='0 0 24 24' width={18}>
            <Path
              d='M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12'
              stroke='#173F33'
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2.2}
            />
          </Svg>
        </View>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.brandName}>
          Quit Smoking
        </Text>
      </View>

      {index < LAST_SLIDE && (
        <Pressable
          accessibilityRole='button'
          onPress={() => setIndex(LAST_SLIDE)}
          style={({ pressed }) => [
            styles.skip,
            { top: headerTop + 15 },
            pressed && styles.pressed,
          ]}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.skipLabel}>
            Skip
          </Text>
        </Pressable>
      )}

      {/* Keyed by slide so each one plays its animations from the start. */}
      <View
        key={`art-${index}`}
        accessibilityElementsHidden
        importantForAccessibility='no-hide-descendants'
        pointerEvents='none'
        style={[
          styles.art,
          {
            left: (frame.width - ART_WIDTH * artScale) / 2,
            top: artTop,
            transform: [{ scale: artScale }],
          },
        ]}
      >
        <Art />
      </View>

      <IntroMotion
        key={`copy-${index}`}
        animation={fadeUp}
        delay='0.2s'
        style={[
          styles.copy,
          {
            top: Math.max(
              474 * vertical,
              artTop + ART_HEIGHT * artScale + 12,
            ),
            bottom: footerBottom + BUTTON_HEIGHT + 12,
          },
        ]}
      >
        {/* Scrolls only when large text does not fit above the buttons. */}
        <ScrollView
          alwaysBounceVertical={false}
          style={{ width: 330 * Math.max(artScale, 0.9) }}
        >
          <Text
            accessibilityRole='header'
            allowFontScaling={false}
            style={[
              styles.title,
              {
                fontSize: 31 * textScale,
                letterSpacing: -0.775 * textScale,
                lineHeight: 35.34 * textScale,
              },
            ]}
          >
            {title}
          </Text>
          <Text
            allowFontScaling={false}
            style={[
              styles.body,
              {
                fontSize: 16 * textScale,
                lineHeight: 24 * textScale,
                marginTop: 14 * textScale,
              },
            ]}
          >
            {body}
          </Text>
        </ScrollView>
      </IntroMotion>

      <View style={[styles.footer, { bottom: footerBottom }]}>
        {index > 0 && (
          <Pressable
            accessibilityLabel='Previous slide'
            accessibilityRole='button'
            onPress={() => setIndex(index - 1)}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Svg fill='none' height={20} viewBox='0 0 24 24' width={20}>
              <Path
                d='m15 18-6-6 6-6'
                stroke='#FFFFFF'
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2.4}
              />
            </Svg>
          </Pressable>
        )}
        <Pressable
          accessibilityRole='button'
          onPress={() => void next()}
          style={({ pressed }) => [styles.next, pressed && styles.pressed]}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.nextLabel}>
            {index < LAST_SLIDE ? 'Next' : 'Let’s begin'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0F2E25', flex: 1, overflow: 'hidden' },
  progress: {
    flexDirection: 'row',
    gap: 6,
    left: 24,
    position: 'absolute',
    right: 24,
  },
  track: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 2,
    flex: 1,
    height: 4,
    overflow: 'hidden',
  },
  filled: {
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
    height: '100%',
    width: '100%',
  },
  brand: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    left: 24,
    position: 'absolute',
  },
  brandIcon: {
    alignItems: 'center',
    backgroundColor: '#9FE3B8',
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  brandName: {
    color: '#FFFFFF',
    fontFamily: 'Roboto_700Bold',
    fontSize: 16,
    letterSpacing: -0.16,
  },
  skip: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    position: 'absolute',
    right: 14,
  },
  skipLabel: { color: '#CFE7DA', fontFamily: 'Roboto_500Medium', fontSize: 15 },
  art: {
    height: ART_HEIGHT,
    position: 'absolute',
    transformOrigin: 'top left',
    width: ART_WIDTH,
  },
  copy: { alignItems: 'center', left: 0, position: 'absolute', right: 0 },
  title: {
    color: '#FFFFFF',
    fontFamily: 'Roboto_700Bold',
    textAlign: 'center',
  },
  body: { color: '#CFE7DA', fontFamily: 'Roboto_400Regular', textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    gap: 12,
    left: 24,
    position: 'absolute',
    right: 24,
  },
  back: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 29,
    borderWidth: 1,
    height: BUTTON_HEIGHT,
    justifyContent: 'center',
    width: 58,
  },
  next: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 29,
    boxShadow: '0 12px 28px rgba(0,0,0,0.25)',
    flex: 1,
    height: BUTTON_HEIGHT,
    justifyContent: 'center',
  },
  nextLabel: {
    color: '#173F33',
    fontFamily: 'Roboto_700Bold',
    fontSize: 17,
    letterSpacing: -0.17,
  },
  pressed: { opacity: 0.85 },
});
