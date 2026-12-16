// Must match the `name` of each entry in app.config.js's react-native-android-widget plugin.
export const WIDGET_NAMES = {
  small: 'SmallStreakWidget',
  medium: 'MediumStreakWidget',
  large: 'LargeStreakWidget',
  craving: 'QuickCravingWidget',
} as const;

export type WidgetName = (typeof WIDGET_NAMES)[keyof typeof WIDGET_NAMES];

export const ALL_WIDGET_NAMES: WidgetName[] = Object.values(WIDGET_NAMES);
