// Hand-drawn stand-ins for the components/AppSymbol.tsx (Material Community Icons)
// glyphs used on the Home screen. Widgets render through SvgWidget, which needs a
// literal SVG string with a baked-in color — there is no font/glyph primitive
// available that carries these exact icons, so these are simplified line-icon
// approximations of the same concepts, close enough at widget scale.
const ICON_PATHS: Record<string, string[]> = {
  leaf: ['M4 20c7 0 13-4 15-13C11 7 5 10 4 20z', 'M9 16c2-3 5-6 9-9'],
  plus: ['M12 5v14', 'M5 12h14'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  lifebuoy: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    'M12 3v5',
    'M12 16v5',
    'M3 12h5',
    'M16 12h5',
  ],
  fire: [
    'M12 2c-1.2 2.8-4 4.4-4 8a4 4 0 0 0 8 0c0-1-.4-1.8-.9-2.6.2 1.6-.8 2.4-1.6 1.8.6-1.8-.4-3.6-1.5-7.2z',
  ],
  'wallet-outline': [
    'M3 6.5A1.5 1.5 0 0 1 4.5 5h13A1.5 1.5 0 0 1 19 6.5V8H3V6.5z',
    'M3 8h17.5A1.5 1.5 0 0 1 22 9.5v8a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 17.5V8z',
    'M16.5 13.5h2',
  ],
  'lightning-bolt': ['M13 2 4 14h6l-1 8 9-12h-6z'],
  coffee: [
    'M4 9h12v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9z',
    'M16 10h1.5a2 2 0 0 1 0 4H16',
    'M8 2v2',
    'M11 2v2',
  ],
  'clock-outline': [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M12 7v5l3.5 2',
  ],
  'silverware-fork-knife': [
    'M7 2v7a2 2 0 0 1-2 2 2 2 0 0 1-2-2V2',
    'M5 11v11',
    'M18 2c-1.7 0-3 2-3 4.5S16.3 11 18 11',
    'M18 2v20',
  ],
  'account-group-outline': [
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5',
    'M16.5 9a2.3 2.3 0 1 0 0-4.6',
    'M15 20c0-2.2 1-4 3-4.7',
  ],
  'alert-circle-outline': [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M12 8v5',
    'M12 16h.01',
  ],
  'water-outline': [
    'M12 3c4 5 7 8.5 7 12a7 7 0 0 1-14 0c0-3.5 3-7 7-12z',
  ],
  repeat: [
    'M4 8h11a3 3 0 0 1 3 3v1',
    'M15 5l3 3-3 3',
    'M20 16H9a3 3 0 0 1-3-3v-1',
    'M9 19l-3-3 3-3',
  ],
};

export type WidgetIconName = keyof typeof ICON_PATHS;

export function widgetIconSvg(
  name: WidgetIconName,
  color: string,
  size = 20,
): string {
  const paths = ICON_PATHS[name]
    .map(
      (d) =>
        `<path d="${d}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}">${paths}</svg>`;
}
