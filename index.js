import 'expo-router/entry';
import { Platform } from 'react-native';

// Home-screen widgets exist only on Android. Loading the handler also subscribes to data
// changes and app backgrounding, so skip it elsewhere to avoid pointless database reads.
if (Platform.OS === 'android') {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  const { widgetTaskHandler } = require('./widgets/widgetTaskHandler');

  registerWidgetTaskHandler(widgetTaskHandler);
}
