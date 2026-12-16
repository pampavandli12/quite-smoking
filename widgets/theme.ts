import type { ColorProp } from 'react-native-android-widget';
import { darkTheme, lightTheme } from '@/theme';

// Plain color literals for widget rendering: widgets can't use react-native-paper's
// ThemeProvider, so we read the same hex values theme/index.ts already exports.
// theme/index.ts types colors as plain `string`, but every value is a hex literal
// at runtime, which is what the widget primitives' `ColorProp` style fields require.
export type WidgetPalette = {
  dark: boolean;
  background: ColorProp;
  cardSurface: ColorProp;
  ringTrack: ColorProp;
  ringFill: ColorProp;
  onSurface: ColorProp;
  onSurfaceVariant: ColorProp;
  primary: ColorProp;
  onPrimary: ColorProp;
  primaryContainer: ColorProp;
  onPrimaryContainer: ColorProp;
  onSurfaceInverse: ColorProp;
  outlineVariant: ColorProp;
};

function buildPalette(theme: typeof lightTheme): WidgetPalette {
  return {
    dark: theme.dark,
    background: theme.colors.background as ColorProp,
    cardSurface: theme.colors.surface as ColorProp,
    ringTrack: theme.colors.surfaceVariant as ColorProp,
    ringFill: theme.colors.primary as ColorProp,
    onSurface: theme.colors.onSurface as ColorProp,
    onSurfaceVariant: theme.colors.onSurfaceVariant as ColorProp,
    primary: theme.colors.primary as ColorProp,
    onPrimary: theme.colors.onPrimary as ColorProp,
    primaryContainer: theme.colors.primaryContainer as ColorProp,
    onPrimaryContainer: theme.colors.onPrimaryContainer as ColorProp,
    onSurfaceInverse: theme.colors.surface as ColorProp,
    outlineVariant: theme.colors.outlineVariant as ColorProp,
  };
}

export const lightPalette = buildPalette(lightTheme);
export const darkPalette = buildPalette(darkTheme);
