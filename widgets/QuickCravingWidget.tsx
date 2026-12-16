'use no memo';

import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { widgetIconSvg } from './icons';
import type { WidgetPalette } from './theme';

// One tap into Rescue. It shows no numbers, so it works even when they can't be read.
export function QuickCravingWidget({ palette }: { palette: WidgetPalette }) {
  return (
    <FlexWidget
      clickAction='OPEN_URI'
      clickActionData={{ uri: 'quitsmoking://rescue' }}
      accessibilityLabel="I'm craving. Opens Rescue."
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: palette.primary,
        borderRadius: 24,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
      }}
    >
      <SvgWidget
        svg={widgetIconSvg('lifebuoy', palette.onPrimary, 20)}
        style={{ width: 20, height: 20 }}
      />
      <TextWidget
        text="I'm craving"
        style={{ fontSize: 16, fontWeight: '700', color: palette.onPrimary, marginLeft: 10 }}
        maxLines={1}
      />
    </FlexWidget>
  );
}
