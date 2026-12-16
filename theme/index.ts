import {
  MD3DarkTheme,
  MD3LightTheme,
  type MD3Theme,
} from 'react-native-paper';

export const designTokens = {
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  radius: { sm: 10, md: 16, lg: 24, hero: 32, pill: 999 },
  motion: {
    instant: 0,
    fast: 140,
    standard: 220,
    slow: 360,
    spring: { damping: 24, stiffness: 220, mass: 0.8 },
  },
} as const;

// Headings use Plus Jakarta Sans; body text stays on Roboto.
export const headingFont = {
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
} as const;

const HEADING_VARIANTS = [
  'displayLarge',
  'displayMedium',
  'displaySmall',
  'headlineLarge',
  'headlineMedium',
  'headlineSmall',
  'titleLarge',
  'titleMedium',
] as const;

function withHeadingFont(fonts: MD3Theme['fonts']): MD3Theme['fonts'] {
  const next = { ...fonts };
  for (const variant of HEADING_VARIANTS) {
    next[variant] = {
      ...fonts[variant],
      fontFamily: headingFont.bold,
      fontWeight: '700',
      letterSpacing: variant.startsWith('title') ? 0 : -0.4,
      // The font's own line height. With large system text, Android grows a fixed line
      // height less than the letters and cuts off the bottom of "g" and "y".
      lineHeight: undefined as unknown as number,
    };
  }
  return next;
}

export type AppTheme = MD3Theme & {
  appColors: {
    success: string;
    successContainer: string;
    warning: string;
    warningContainer: string;
    info: string;
    premium: string;
    premiumContainer: string;
    heroStart: string;
    heroEnd: string;
    /** Soft mint and sky behind the plant. */
    plantTop: string;
    plantBottom: string;
    water: string;
    bloom: string;
  };
};

export const lightTheme: AppTheme = {
  ...MD3LightTheme,
  roundness: designTokens.radius.md,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#1E6350',
    inversePrimary: '#7FD6B0',
    inverseSurface: '#1C2B25',
    inverseOnSurface: '#F0F4F1',
    onPrimary: '#FFFFFF',
    primaryContainer: '#D8EDE2',
    onPrimaryContainer: '#0E3B2E',
    secondary: '#49766F',
    secondaryContainer: '#E2F0E8',
    tertiary: '#6A6551',
    background: '#F4F3EC',
    surface: '#FFFFFF',
    surfaceVariant: '#E9EDE5',
    surfaceDisabled: '#DDDCD6',
    onSurface: '#13231C',
    onSurfaceVariant: '#4C5E55',
    outline: '#7A8580',
    outlineVariant: '#E2E6DD',
    error: '#B3524E',
    errorContainer: '#FFDAD7',
    elevation: {
      ...MD3LightTheme.colors.elevation,
      level1: '#FFFFFF',
      level2: '#FBFCF8',
      level3: '#E9F1EA',
    },
  },
  fonts: {
    ...withHeadingFont(MD3LightTheme.fonts),
    default: {
      ...MD3LightTheme.fonts.default,
      fontFamily: 'Roboto_400Regular',
    },
  },
  appColors: {
    success: '#2D7258',
    successContainer: '#D8F2E5',
    warning: '#9A681C',
    warningContainer: '#FBE9C8',
    info: '#35736C',
    premium: '#8A681E',
    premiumContainer: '#F7E8B7',
    heroStart: '#174A3C',
    heroEnd: '#2D7165',
    plantTop: '#E2F0E8',
    plantBottom: '#F6FAF5',
    water: '#4F9FDB',
    bloom: '#D5748F',
  },
};

export const darkTheme: AppTheme = {
  ...MD3DarkTheme,
  roundness: designTokens.radius.md,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#6FD3A6',
    inversePrimary: '#1E6350',
    inverseSurface: '#E1E6E2',
    inverseOnSurface: '#1A2420',
    onPrimary: '#08261B',
    primaryContainer: '#21483A',
    onPrimaryContainer: '#D8EDE2',
    secondary: '#AFCEC7',
    secondaryContainer: '#22392F',
    tertiary: '#D3C9A8',
    background: '#0E1613',
    surface: '#16201B',
    surfaceVariant: '#26352D',
    onSurface: '#E7F0EA',
    onSurfaceVariant: '#A9BAB0',
    outline: '#87938D',
    outlineVariant: '#2B3B33',
    error: '#FFB4AF',
    errorContainer: '#733330',
    elevation: {
      ...MD3DarkTheme.colors.elevation,
      level1: '#18231E',
      level2: '#1B2722',
      level3: '#22302A',
    },
  },
  fonts: {
    ...withHeadingFont(MD3DarkTheme.fonts),
    default: {
      ...MD3DarkTheme.fonts.default,
      fontFamily: 'Roboto_400Regular',
    },
  },
  appColors: {
    success: '#8ED3B2',
    successContainer: '#1A4F3C',
    warning: '#E9C176',
    warningContainer: '#563F17',
    info: '#92D4CB',
    premium: '#E7C76C',
    premiumContainer: '#4F421D',
    heroStart: '#173E34',
    heroEnd: '#245B52',
    plantTop: '#1D352B',
    plantBottom: '#17231D',
    water: '#7FBDEB',
    bloom: '#F4B8C6',
  },
};
