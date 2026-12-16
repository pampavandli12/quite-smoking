'use no memo';

import { FlexWidget, OverlapWidget, SvgWidget } from 'react-native-android-widget';

// Mirrors the ring math in components/ui.tsx's ProgressRing, rendered as a single
// SVG string since widgets can't use react-native-svg directly.
export function progressRingSvg({
  progress,
  size,
  strokeWidth,
  trackColor,
  fillColor,
}: {
  progress: number;
  size: number;
  strokeWidth: number;
  trackColor: string;
  fillColor: string;
}): string {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const dashOffset = circumference * (1 - clamped);
  const center = size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${trackColor}" stroke-width="${strokeWidth}" />
    <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${fillColor}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${circumference} ${circumference}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 ${center} ${center})" />
  </svg>`;
}

export function ProgressRingWidget({
  progress,
  size,
  strokeWidth = 10,
  trackColor,
  fillColor,
  children,
}: {
  progress: number;
  size: number;
  strokeWidth?: number;
  trackColor: string;
  fillColor: string;
  children?: any;
}) {
  return (
    <OverlapWidget style={{ width: size, height: size }}>
      <SvgWidget
        svg={progressRingSvg({ progress, size, strokeWidth, trackColor, fillColor })}
        style={{ width: size, height: size }}
      />
      <FlexWidget
        style={{
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
      </FlexWidget>
    </OverlapWidget>
  );
}
