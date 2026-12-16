import type {
  BottomTabBarProps,
  BottomTabNavigationOptions,
} from 'expo-router/js-tabs';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from 'react-native-paper';
import { useAppMotion } from '@/hooks/useAppMotion';
import { haptics } from '@/utils/haptics';

const ACTIVE_DURATION = 260;
const LABEL_WIDTH = 66;

type TabBarItemProps = {
  activeBackground: string;
  activeColor: string;
  icon?: BottomTabNavigationOptions['tabBarIcon'];
  inactiveColor: string;
  isFocused: boolean;
  label: string;
  onLongPress: () => void;
  onPress: () => void;
  testID: string;
};

// Only the active tab shows its label; the pill grows to make room for it.
function TabBarItem({
  activeBackground,
  activeColor,
  icon,
  inactiveColor,
  isFocused,
  label,
  onLongPress,
  onPress,
  testID,
}: TabBarItemProps) {
  const { reduceMotion } = useAppMotion();
  const progress = useDerivedValue(() =>
    withTiming(isFocused ? 1 : 0, {
      duration: reduceMotion ? 0 : ACTIVE_DURATION,
    }),
  );
  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ['transparent', activeBackground],
    ),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    marginLeft: 6 * progress.value,
    maxWidth: LABEL_WIDTH * progress.value,
    opacity: progress.value,
  }));
  const color = isFocused ? activeColor : inactiveColor;

  return (
    <Pressable
      accessibilityRole='tab'
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      hitSlop={{ top: 11, bottom: 11 }}
      onLongPress={onLongPress}
      onPress={onPress}
      testID={testID}
    >
      <Animated.View style={[styles.item, pillStyle]}>
        {icon?.({ focused: isFocused, color, size: 23 })}
        <Animated.Text
          maxFontSizeMultiplier={1.1}
          numberOfLines={1}
          style={[styles.label, { color }, labelStyle]}
        >
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

function CustomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents='box-none'
      style={[styles.floatingArea, { paddingBottom: Math.max(insets.bottom, 12) }]}
    >
      <View
        accessibilityRole='tablist'
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.elevation.level2,
            borderColor: theme.colors.outlineVariant,
            shadowColor: theme.colors.shadow,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : typeof options.title === 'string'
                ? options.title
                : route.name;

          const handlePress = () => {
            const tabPressEvent = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !tabPressEvent.defaultPrevented) {
              haptics.select();
              navigateToTab(route.key);
            }
          };

          const handleLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TabBarItem
              activeBackground={theme.colors.primaryContainer}
              activeColor={theme.colors.onPrimaryContainer}
              icon={options.tabBarIcon}
              inactiveColor={theme.colors.onSurfaceVariant}
              isFocused={isFocused}
              key={route.key}
              label={label}
              onLongPress={handleLongPress}
              onPress={handlePress}
              testID={`tab-${route.name}`}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingArea: {
    alignItems: 'center',
    bottom: 0,
    left: 0,
    paddingHorizontal: 12,
    position: 'absolute',
    right: 0,
  },
  container: {
    alignItems: 'center',
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    maxWidth: 520,
    minHeight: 68,
    paddingHorizontal: 10,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: Platform.OS === 'ios' ? 0.16 : 0.22,
    shadowRadius: 24,
    width: '100%',
  },
  item: {
    alignItems: 'center',
    borderRadius: 23,
    flexDirection: 'row',
    height: 46,
    justifyContent: 'center',
    minWidth: 48,
    paddingHorizontal: 12,
  },
  label: {
    fontFamily: 'Roboto_700Bold',
    fontSize: 13,
    includeFontPadding: false,
  },
});

export default CustomTabBar;
