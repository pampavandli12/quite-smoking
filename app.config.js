const androidReleaseProguardRules = require('./plugins/androidReleaseProguardRules');

const DEV_REVENUECAT_ANDROID_API_KEY = 'test_rGcJzBvPICvxCewJbeUyPjmGKeO';

if (!process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY) {
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY =
    DEV_REVENUECAT_ANDROID_API_KEY;
}

export default ({ config }) => ({
  expo: {
    name: 'Quit Smoking',
    slug: 'quit-smoking',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'quitsmoking',
    userInterfaceStyle: 'automatic',

    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.dailyapplabs.quitsmoke',
    },

    android: {
      adaptiveIcon: {
        backgroundColor: '#E7F1EE',
        foregroundImage: './assets/images/android-icon-foreground.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      allowBackup: false,
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
      ],
      predictiveBackGestureEnabled: false,
      package: 'com.dailyapplabs.quitsmoke',
    },

    web: {
      output: 'static',
      favicon: './assets/images/favicon.png',
    },

    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          image: './assets/icons/splash-icon-dark.png',
          imageWidth: 200,
          resizeMode: 'contain',
          backgroundColor: '#ffffff',
          dark: {
            image: './assets/icons/splash-icon-light.png',
            backgroundColor: '#000000',
          },
        },
      ],
      'expo-font',
      'expo-notifications',
      'expo-web-browser',
      [
        'expo-dev-client',
        {
          addGeneratedScheme: false,
        },
      ],
      [
        'expo-build-properties',
        {
          android: {
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            enablePngCrunchInReleaseBuilds: true,
            extraProguardRules: androidReleaseProguardRules,
          },
        },
      ],
      './plugins/withAndroidReleaseHardening',
      [
        'react-native-android-widget',
        {
          widgets: [
            {
              name: 'SmallStreakWidget',
              label: 'Quit Smoking: Streak',
              description: 'Your plant, your good days and today’s progress.',
              minWidth: '140dp',
              minHeight: '140dp',
              resizeMode: 'none',
              updatePeriodMillis: 1800000,
            },
            {
              name: 'MediumStreakWidget',
              label: 'Quit Smoking: Daily Rhythm',
              description:
                'Your plant and today’s progress, with a quick way to log a cigarette.',
              minWidth: '250dp',
              minHeight: '200dp',
              maxResizeHeight: '310dp',
              resizeMode: 'vertical',
              updatePeriodMillis: 1800000,
            },
            {
              name: 'LargeStreakWidget',
              label: 'Quit Smoking: Full Rhythm',
              description:
                'The full Today card: your plant, progress, savings, craving support and logging.',
              minWidth: '250dp',
              minHeight: '380dp',
              maxResizeHeight: '460dp',
              resizeMode: 'vertical',
              updatePeriodMillis: 1800000,
            },
            {
              name: 'QuickCravingWidget',
              label: 'Quit Smoking: Quick craving',
              description: 'One tap to Rescue when a craving hits.',
              minWidth: '250dp',
              minHeight: '50dp',
              resizeMode: 'none',
              updatePeriodMillis: 1800000,
            },
          ],
        },
      ],
    ],

    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },

    extra: {
      router: {},
      eas: {
        projectId: 'ac159556-9ec1-4d90-a104-4c0483eeb119',
      },

      PAYWALL_BYPASS: process.env.PAYWALL_BYPASS || 'false',
    },
  },
});
