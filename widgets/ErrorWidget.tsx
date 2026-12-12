'use no memo';

import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetPalette } from './theme';
import type { ErrorView } from './views';

// Fits the smallest widget (140dp square), so every size can share it.
export function ErrorWidget({ palette, view }: { palette: WidgetPalette; view: ErrorView }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: palette.cardSurface,
        borderRadius: 22,
        padding: 14,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text={view.title}
        style={{ fontSize: 14, fontWeight: '700', color: palette.onSurface, textAlign: 'center' }}
        maxLines={1}
        truncate='END'
      />
      <TextWidget
        text={view.message}
        style={{ fontSize: 11, color: palette.onSurfaceVariant, marginTop: 4, textAlign: 'center' }}
        maxLines={2}
        truncate='END'
      />
      <FlexWidget
        clickAction={view.retryAction}
        clickActionData={view.retryData}
        style={{
          height: 36,
          marginTop: 10,
          paddingHorizontal: 18,
          borderRadius: 18,
          backgroundColor: palette.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TextWidget
          text='Try again'
          style={{ fontSize: 12, fontWeight: '700', color: palette.onPrimary }}
          maxLines={1}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
