import {
  breathe,
  fadeUp,
  floaty,
  heal,
  pop,
  ring,
  ripple,
  rise,
  smoke,
  tap,
} from '@/components/intro/introAnimations';
import { IntroMotion } from '@/components/intro/IntroMotion';
import { LEFT_LEAF, LungLeaves, RIGHT_LEAF } from '@/components/intro/LungLeaves';
import type { ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

/** Every illustration is drawn on this canvas, then scaled by the screen. */
export const ART_WIDTH = 320;
export const ART_HEIGHT = 310;

const MINT = '#9FE3B8';
const INK = '#173F33';
const MUTED = '#CFE7DA';

function Glow({
  size,
  left,
  top,
  opacity,
}: {
  size: number;
  left: number;
  top: number;
  opacity: number;
}) {
  // CSS sizes a circle gradient to the farthest corner: half the side x √2.
  return (
    <Svg height={size} style={[styles.abs, { left, top }]} width={size}>
      <Defs>
        <RadialGradient cx='50%' cy='50%' id='glow' r='70.71%'>
          <Stop offset={0} stopColor={MINT} stopOpacity={opacity} />
          <Stop offset={0.7} stopColor={MINT} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} fill='url(#glow)' r={size / 2} />
    </Svg>
  );
}

const PARTICLES = [
  { left: 80, top: 120, size: 8, delay: '0s' },
  { left: 236, top: 140, size: 6, delay: '1.1s' },
  { left: 156, top: 40, size: 5, delay: '2s' },
  { left: 60, top: 220, size: 6, delay: '2.6s' },
  { left: 262, top: 230, size: 7, delay: '0.6s' },
] as const;

function BreatheArt() {
  return (
    <>
      <Glow left={30} opacity={0.28} size={260} top={15} />
      <IntroMotion animation={pop} delay='0.1s' style={styles.lungs}>
        <IntroMotion animation={breathe} style={styles.breatheOrigin}>
          <LungLeaves airway left={MINT} right='#7CC491' veins />
        </IntroMotion>
      </IntroMotion>
      {PARTICLES.map(({ left, top, size, delay }) => (
        <IntroMotion
          key={`${left}-${top}`}
          animation={rise}
          delay={delay}
          hideWhenReduced
          style={[
            styles.particle,
            { borderRadius: size / 2, height: size, left, top, width: size },
          ]}
        />
      ))}
    </>
  );
}

function LogArt() {
  return (
    <>
      <IntroMotion animation={fadeUp} style={styles.logCard}>
        <View style={styles.logSummary}>
          <Svg height={66} viewBox='0 0 66 66' width={66}>
            <Circle
              cx={33}
              cy={33}
              fill='none'
              r={27}
              stroke='#FFFFFF'
              strokeOpacity={0.2}
              strokeWidth={8}
            />
            <Circle
              cx={33}
              cy={33}
              fill='none'
              r={27}
              stroke={MINT}
              strokeDasharray='85 170'
              strokeLinecap='round'
              strokeWidth={8}
              transform='rotate(-90 33 33)'
            />
          </Svg>
          <View>
            <ArtText style={styles.logToday}>Today</ArtText>
            <ArtText style={styles.logCount}>
              1 <ArtText style={styles.logTarget}>of 2</ArtText>
            </ArtText>
          </View>
        </View>
        <View style={styles.logAction}>
          <IntroMotion animation={tap} style={styles.logButton}>
            <Svg fill='none' height={17} viewBox='0 0 24 24' width={17}>
              <Path
                d='M5 12h14M12 5v14'
                stroke={INK}
                strokeLinecap='round'
                strokeWidth={2.6}
              />
            </Svg>
            <ArtText style={styles.logButtonLabel}>I smoked</ArtText>
          </IntroMotion>
          <IntroMotion animation={ripple} hideWhenReduced style={styles.logRipple} />
        </View>
      </IntroMotion>
      <IntroMotion animation={pop} delay='0.8s' style={styles.loggedPill}>
        <ArtText style={styles.loggedLabel}>Logged · 4:12 PM</ArtText>
      </IntroMotion>
    </>
  );
}

const TRIGGERS = [
  {
    label: 'Stress',
    left: 30,
    top: 48,
    popDelay: '0.3s',
    floatDelay: '0s',
    icon: 'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z',
  },
  {
    label: 'Chai',
    left: 190,
    top: 64,
    popDelay: '0.45s',
    floatDelay: '0.8s',
    icon: 'M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM6 2v2M10 2v2M14 2v2',
  },
  {
    label: 'After meals',
    left: 14,
    top: 200,
    popDelay: '0.6s',
    floatDelay: '1.6s',
    icon: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 3 2h2Zm0 0v7',
  },
  {
    label: 'Boredom',
    left: 176,
    top: 218,
    popDelay: '0.75s',
    floatDelay: '0.4s',
    icon: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2',
  },
  {
    label: 'Social',
    left: 106,
    top: 258,
    popDelay: '0.9s',
    floatDelay: '1.2s',
    icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  },
] as const;

function TriggersArt() {
  return (
    <>
      <IntroMotion animation={pop} style={styles.question}>
        <ArtText style={styles.questionLabel}>What&apos;s your trigger?</ArtText>
      </IntroMotion>
      {TRIGGERS.map(({ label, left, top, popDelay, floatDelay, icon }) => (
        <IntroMotion
          key={label}
          animation={pop}
          delay={popDelay}
          style={[styles.abs, { left, top }]}
        >
          <IntroMotion animation={floaty} delay={floatDelay} style={styles.chip}>
            <View style={styles.triggerIcon}>
              <Svg fill='none' height={16} viewBox='0 0 24 24' width={16}>
                <Path
                  d={icon}
                  stroke='#215C4A'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2.2}
                />
              </Svg>
            </View>
            <ArtText style={styles.chipLabel}>{label}</ArtText>
          </IntroMotion>
        </IntroMotion>
      ))}
    </>
  );
}

function CravingArt() {
  return (
    <>
      <IntroMotion
        animation={ring}
        style={[styles.ring, { borderRadius: 150, height: 300, left: 10, top: 0, width: 300 }]}
      />
      <IntroMotion
        animation={ring}
        delay='0.25s'
        style={[
          styles.ring,
          styles.ringMiddle,
          { borderRadius: 112, height: 224, left: 48, top: 38, width: 224 },
        ]}
      />
      <IntroMotion animation={ring} delay='0.5s' style={styles.ringCore}>
        <Svg height={40} viewBox='0 0 220 240' width={40}>
          <Path d={LEFT_LEAF} fill='#2E8A68' />
          <Path d={RIGHT_LEAF} fill='#1F5A47' />
          <Path
            d='M110 22 L110 76'
            stroke='#1F5A47'
            strokeLinecap='round'
            strokeWidth={12}
          />
        </Svg>
        <ArtText style={styles.breatheLabel}>Breathe in</ArtText>
        <ArtText style={styles.breatheTime}>2:58</ArtText>
      </IntroMotion>
    </>
  );
}

const SMOKE_PUFFS = [
  { left: 118, top: 150, size: 26, opacity: 0.55, delay: '0.2s' },
  { left: 176, top: 170, size: 22, opacity: 0.5, delay: '0.6s' },
  { left: 96, top: 200, size: 18, opacity: 0.5, delay: '1s' },
] as const;

function ProgressArt() {
  return (
    <>
      <Glow left={30} opacity={0.24} size={260} top={15} />
      <View style={styles.lungs}>
        <LungLeaves left='#6E7C76' right='#5E6B66' />
      </View>
      <IntroMotion animation={heal} style={styles.lungs}>
        <IntroMotion animation={breathe} delay='2.6s' style={styles.breatheOrigin}>
          <LungLeaves left={MINT} right='#7CC491' />
        </IntroMotion>
      </IntroMotion>
      <View style={styles.lungs}>
        <LungLeaves airway />
      </View>
      {SMOKE_PUFFS.map(({ left, top, size, opacity, delay }) => (
        <IntroMotion
          key={left}
          animation={smoke}
          delay={delay}
          hideWhenReduced
          style={[
            styles.abs,
            {
              backgroundColor: `rgba(205,215,210,${opacity})`,
              borderRadius: size / 2,
              height: size,
              left,
              top,
              width: size,
            },
          ]}
        />
      ))}
      <IntroMotion animation={pop} delay='1.8s' style={styles.streakPill}>
        <Svg fill='none' height={15} viewBox='0 0 24 24' width={15}>
          <Path
            d='M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z'
            stroke='#E86B1F'
            strokeLinecap='round'
            strokeLinejoin='round'
            strokeWidth={2.4}
          />
        </Svg>
        <ArtText style={styles.loggedLabel}>7 smoke-free days</ArtText>
      </IntroMotion>
    </>
  );
}

const PROMISES = [
  { label: 'No account', left: 4, top: 214, delay: '0.5s' },
  { label: 'No sign-up', left: 172, top: 214, delay: '0.7s' },
  { label: 'Stays on your phone', left: 62, top: 262, delay: '0.9s' },
] as const;

function PrivacyArt() {
  return (
    <>
      <Glow left={50} opacity={0.28} size={220} top={10} />
      <IntroMotion animation={pop} delay='0.1s' style={styles.lock}>
        <Svg fill='none' height={68} viewBox='0 0 24 24' width={68}>
          <Rect
            height={11}
            rx={2}
            stroke={INK}
            strokeLinejoin='round'
            strokeWidth={1.9}
            width={18}
            x={3}
            y={11}
          />
          <Path
            d='M7 11V7a5 5 0 0 1 10 0v4'
            stroke={INK}
            strokeLinecap='round'
            strokeLinejoin='round'
            strokeWidth={1.9}
          />
        </Svg>
      </IntroMotion>
      {PROMISES.map(({ label, left, top, delay }) => (
        <IntroMotion
          key={label}
          animation={fadeUp}
          delay={delay}
          style={[styles.abs, styles.chip, { left, top }]}
        >
          <View style={styles.checkIcon}>
            <Svg fill='none' height={14} viewBox='0 0 24 24' width={14}>
              <Path
                d='M20 6 9 17l-5-5'
                stroke='#FFFFFF'
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={3}
              />
            </Svg>
          </View>
          <ArtText style={styles.chipLabel}>{label}</ArtText>
        </IntroMotion>
      ))}
    </>
  );
}

/** Text inside an illustration: part of the picture, so it never rescales. */
function ArtText(props: React.ComponentProps<typeof Text>) {
  return <Text allowFontScaling={false} {...props} />;
}

export type IntroSlide = {
  title: string;
  body: string;
  Art: ComponentType;
};

export const INTRO_SLIDES: readonly IntroSlide[] = [
  {
    title: 'Breathe easier, one day at a time',
    body: 'Track, understand and cut down on smoking at your own pace. No pressure, just progress.',
    Art: BreatheArt,
  },
  {
    title: 'Log a cigarette in one tap',
    body: 'An honest picture of your day in a second. Even straight from your home screen widget.',
    Art: LogArt,
  },
  {
    title: 'Discover what makes you smoke',
    body: 'Tag each moment with a trigger and spot your patterns before the next craving hits.',
    Art: TriggersArt,
  },
  {
    title: 'Ride out every craving',
    body: 'When an urge hits, tap “I’m craving”. A few minutes of guided breathing helps it pass.',
    Art: CravingArt,
  },
  {
    title: 'Watch your progress and savings grow',
    body: 'Every smoke-free day counts. Every cigarette you skip is money back in your pocket.',
    Art: ProgressArt,
  },
  {
    title: 'Private by design',
    body: 'Your history lives only on this phone. No account, no sign-up. Just you and your progress.',
    Art: PrivacyArt,
  },
];

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  lungs: { height: 240, left: 50, position: 'absolute', top: 30, width: 220 },
  breatheOrigin: { transformOrigin: '50% 20%' },
  particle: { backgroundColor: '#DDF5E7', position: 'absolute' },
  logCard: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 26,
    borderWidth: 1,
    left: 22,
    padding: 22,
    position: 'absolute',
    top: 74,
    width: 276,
  },
  logSummary: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  logToday: { color: MUTED, fontFamily: 'Roboto_400Regular', fontSize: 13 },
  logCount: {
    color: '#FFFFFF',
    fontFamily: 'Roboto_700Bold',
    fontSize: 28,
    letterSpacing: -0.56,
  },
  logTarget: { color: MUTED, fontFamily: 'Roboto_500Medium', fontSize: 15 },
  logAction: { marginTop: 18 },
  logButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    flexDirection: 'row',
    gap: 8,
    height: 50,
    justifyContent: 'center',
  },
  logButtonLabel: { color: INK, fontFamily: 'Roboto_700Bold', fontSize: 15 },
  logRipple: {
    backgroundColor: '#2E8A68',
    borderRadius: 20,
    height: 40,
    left: 160,
    position: 'absolute',
    top: 5,
    width: 40,
  },
  loggedPill: {
    backgroundColor: MINT,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'absolute',
    right: 6,
    top: 34,
  },
  loggedLabel: { color: INK, fontFamily: 'Roboto_700Bold', fontSize: 13 },
  question: {
    backgroundColor: MINT,
    borderRadius: 999,
    left: 76,
    paddingHorizontal: 18,
    paddingVertical: 12,
    position: 'absolute',
    top: 134,
  },
  questionLabel: { color: INK, fontFamily: 'Roboto_700Bold', fontSize: 14 },
  chip: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 7,
    paddingRight: 14,
    paddingVertical: 7,
  },
  chipLabel: { color: INK, fontFamily: 'Roboto_500Medium', fontSize: 14 },
  triggerIcon: {
    alignItems: 'center',
    backgroundColor: '#E4F3EA',
    borderRadius: 15,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  ring: { backgroundColor: 'rgba(159,227,184,0.10)', position: 'absolute' },
  ringMiddle: { backgroundColor: 'rgba(159,227,184,0.16)' },
  ringCore: {
    alignItems: 'center',
    backgroundColor: MINT,
    borderRadius: 74,
    height: 148,
    justifyContent: 'center',
    left: 86,
    position: 'absolute',
    top: 76,
    width: 148,
  },
  breatheLabel: {
    color: INK,
    fontFamily: 'Roboto_700Bold',
    fontSize: 18,
    marginTop: 6,
  },
  breatheTime: {
    color: '#1F5A47',
    fontFamily: 'Roboto_500Medium',
    fontSize: 14,
    marginTop: 2,
  },
  streakPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    left: 0,
    paddingLeft: 10,
    paddingRight: 14,
    paddingVertical: 8,
    position: 'absolute',
    top: 44,
  },
  lock: {
    alignItems: 'center',
    backgroundColor: MINT,
    borderRadius: 75,
    height: 150,
    justifyContent: 'center',
    left: 85,
    position: 'absolute',
    top: 40,
    width: 150,
  },
  checkIcon: {
    alignItems: 'center',
    backgroundColor: '#215C4A',
    borderRadius: 13,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
});
