// Plant artwork as plain SVG strings, so the app (react-native-svg) and the home-screen
// widgets (SvgWidget) draw exactly the same plant. Canvas: 240 × 240, ground at y = 216.

export type TreeLayer = 'all' | 'ground' | 'plant';

type Palette = {
  leaves: [string, string, string, string];
  trunk: string;
  trunkShade: string;
  flower: string;
  flowerHeart: string;
  fruit: string;
};
type Blob = [x: number, y: number, r: number, color: 0 | 1 | 2 | 3];
type Point = [x: number, y: number];

const HEALTHY: Palette = {
  leaves: ['#2A8A66', '#46A57C', '#7ECBA1', '#B5E4C6'],
  trunk: '#7B5A3E',
  trunkShade: '#5E432D',
  flower: '#F4B8C6',
  flowerHeart: '#FFFFFF',
  fruit: '#F0B544',
};
const THIRSTY: Palette = {
  leaves: ['#8A9272', '#A0A683', '#B9BB98', '#CFCFB2'],
  trunk: '#84705E',
  trunkShade: '#6B5A4B',
  flower: '#D9C3BF',
  flowerHeart: '#F3EDE6',
  fruit: '#CDB37E',
};

const circle = (x: number, y: number, r: number, fill: string, opacity = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
const stroke = (d: string, color: string, width: number, opacity = 1) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none" opacity="${opacity}"/>`;
const sparkle = (x: number, y: number, size: number) => {
  const small = size * 0.28;
  return `<path d="M${x} ${y - size}L${x + small} ${y - small}L${x + size} ${y}L${x + small} ${y + small}L${x} ${y + size}L${x - small} ${y + small}L${x - size} ${y}L${x - small} ${y - small}z" fill="#F0B544"/>`;
};

function ground(dark: boolean) {
  const [outer, inner] = dark ? ['#25453A', '#2F5848'] : ['#C9E5D6', '#B2D8C2'];
  return `<ellipse cx="120" cy="219" rx="88" ry="12" fill="${outer}"/><ellipse cx="120" cy="217" rx="58" ry="7" fill="${inner}"/>`;
}

function trunk(p: Palette, width: number, top: number, branches: string[] = []) {
  const middle = (216 + top) / 2;
  return [
    `<path d="M${120 - width * 1.1} 216Q120 ${216 - width * 1.6} ${120 + width * 1.1} 216z" fill="${p.trunk}"/>`,
    stroke(`M120 216C119 ${middle + 8} 121 ${middle - 8} 120 ${top}`, p.trunk, width),
    stroke(
      `M${120 + width * 0.18} 214C${121 + width * 0.18} ${middle} ${122 + width * 0.18} ${middle - 8} ${120 + width * 0.18} ${top + 4}`,
      p.trunkShade,
      Math.max(1.5, width * 0.25),
      0.55,
    ),
    ...branches.map((d) => stroke(d, p.trunk, width * 0.45)),
  ].join('');
}

const foliage = (p: Palette, blobs: Blob[]) =>
  blobs.map(([x, y, r, color]) => circle(x, y, r, p.leaves[color])).join('');

const flowers = (p: Palette, points: Point[], size: number) =>
  points
    .map(([x, y]) => {
      const petals = [0, 72, 144, 216, 288]
        .map((angle) => {
          const radians = ((angle - 90) * Math.PI) / 180;
          return circle(
            Number((x + Math.cos(radians) * size * 0.75).toFixed(1)),
            Number((y + Math.sin(radians) * size * 0.75).toFixed(1)),
            Number((size * 0.62).toFixed(1)),
            p.flower,
          );
        })
        .join('');
      return petals + circle(x, y, Number((size * 0.45).toFixed(1)), p.flowerHeart);
    })
    .join('');

const BUSH: Blob[] = [
  [82, 182, 28, 0], [158, 182, 28, 0], [120, 172, 36, 1],
  [96, 160, 24, 2], [146, 162, 24, 2], [120, 146, 22, 3],
];
const TALL_BUSH: Blob[] = [
  [76, 180, 30, 0], [164, 180, 30, 0], [120, 166, 42, 1], [92, 150, 28, 2],
  [150, 152, 28, 2], [120, 128, 26, 3], [120, 188, 26, 0],
];
const BUSH_STEMS = [
  'M120 216C119 200 120 190 120 176',
  'M116 216C108 204 98 196 88 186',
  'M124 216C132 204 142 196 152 186',
];
const TREE_BRANCHES = ['M120 150Q100 140 88 124', 'M120 138Q142 128 154 112'];
const GREAT_BRANCHES = ['M120 156Q96 144 78 124', 'M120 140Q146 128 162 108'];
const GREAT_CROWN: Blob[] = [
  [76, 114, 36, 0], [166, 112, 38, 2], [120, 124, 34, 0], [120, 86, 50, 1],
  [96, 56, 30, 2], [148, 58, 30, 3], [52, 144, 24, 1], [190, 142, 24, 1], [120, 50, 26, 3],
];
const GREAT_FLOWERS: Point[] = [
  [84, 70], [150, 60], [118, 40], [62, 122], [176, 116], [104, 106], [138, 98],
];
const FRUIT: Point[] = [
  [92, 128], [148, 126], [122, 74], [70, 104], [172, 94], [100, 92], [146, 88],
];

function plant(stage: number, p: Palette, thirsty: boolean): string {
  switch (stage) {
    case 0:
      return [
        `<ellipse cx="120" cy="209" rx="11" ry="7" fill="${p.trunk}"/>`,
        stroke('M113 207c3-3 11-3 14 0', p.trunkShade, 1.6),
        thirsty ? '' : sparkle(154, 184, 8) + sparkle(88, 192, 6),
      ].join('');
    case 1:
      return [
        stroke('M120 214C120 202 121 194 120 184', p.leaves[1], 4.5),
        `<path d="M120 192C105 192 94 181 94 167C110 167 120 177 120 192z" fill="${p.leaves[1]}"/>`,
        `<path d="M120 187C135 187 146 176 146 162C130 162 120 172 120 187z" fill="${p.leaves[2]}"/>`,
      ].join('');
    case 2:
      return [
        stroke('M120 214C119 194 121 172 120 146', p.leaves[0], 5),
        `<path d="M120 196C102 197 88 185 86 168C105 167 119 178 120 196z" fill="${p.leaves[0]}"/>`,
        `<path d="M120 190C138 191 152 179 154 162C135 161 121 172 120 190z" fill="${p.leaves[1]}"/>`,
        `<path d="M120 166C106 166 95 156 94 142C109 142 119 151 120 166z" fill="${p.leaves[1]}"/>`,
        `<path d="M120 160C134 160 145 150 146 136C131 136 121 145 120 160z" fill="${p.leaves[2]}"/>`,
        `<path d="M120 150C112 142 112 130 120 120C128 130 128 142 120 150z" fill="${p.leaves[3]}"/>`,
      ].join('');
    case 3:
      return (
        trunk(p, 5, 150) +
        foliage(p, [[103, 151, 17, 0], [138, 151, 18, 2], [120, 138, 26, 1], [121, 121, 16, 3]])
      );
    case 4:
      return BUSH_STEMS.map((d) => stroke(d, p.trunk, 5)).join('') + foliage(p, BUSH);
    case 5:
      return (
        BUSH_STEMS.map((d) => stroke(d, p.trunk, 6)).join('') +
        foliage(p, TALL_BUSH) +
        ([[92, 142], [150, 146], [120, 122], [76, 172], [164, 174], [122, 160]] as Point[])
          .map(
            ([x, y]) =>
              `<path d="M${x} ${y + 6}C${x - 6} ${y + 2} ${x - 4} ${y - 5} ${x} ${y - 8}C${x + 4} ${y - 5} ${x + 6} ${y + 2} ${x} ${y + 6}z" fill="${p.flower}"/>`,
          )
          .join('')
      );
    case 6:
      return (
        BUSH_STEMS.map((d) => stroke(d, p.trunk, 6)).join('') +
        foliage(p, TALL_BUSH) +
        flowers(
          p,
          [[92, 142], [150, 144], [120, 118], [72, 174], [168, 174], [122, 158], [98, 178], [146, 180]],
          8,
        )
      );
    case 7:
      return (
        trunk(p, 8, 122) +
        foliage(p, [
          [94, 127, 24, 0], [147, 127, 25, 2], [120, 136, 20, 0], [120, 108, 34, 1],
          [110, 90, 22, 2], [134, 92, 20, 3],
        ])
      );
    case 8:
      return (
        trunk(p, 11, 112, TREE_BRANCHES) +
        foliage(p, [
          [84, 120, 30, 0], [158, 118, 32, 2], [120, 130, 26, 0], [120, 96, 42, 1],
          [100, 72, 26, 2], [142, 72, 26, 3], [64, 142, 18, 1], [178, 142, 18, 1],
        ])
      );
    case 9:
      return (
        trunk(p, 15, 104, GREAT_BRANCHES) +
        foliage(p, GREAT_CROWN) +
        FRUIT.map(([x, y]) => circle(x, y, 6, p.fruit)).join('')
      );
    default:
      return [
        trunk(p, 17, 104, GREAT_BRANCHES),
        foliage(p, [[38, 120, 22, 0], [204, 118, 22, 2], ...GREAT_CROWN, [120, 26, 22, 2]]),
        flowers(p, GREAT_FLOWERS, 6),
        FRUIT.map(([x, y]) => circle(x, y, 5.5, p.fruit)).join(''),
        thirsty ? '' : sparkle(28, 60, 8) + sparkle(212, 44, 7) + sparkle(222, 92, 5),
      ].join('');
  }
}

export function treeSvg({
  stage,
  thirsty = false,
  dark = false,
  layer = 'all',
}: {
  stage: number;
  thirsty?: boolean;
  dark?: boolean;
  layer?: TreeLayer;
}): string {
  const art = plant(stage, thirsty ? THIRSTY : HEALTHY, thirsty);
  // Thirsty plants sink a little towards the ground, which stays where it was.
  const body = thirsty
    ? `<g transform="translate(-2.4 15.1) scale(1.02 0.93)">${art}</g>`
    : `<g>${art}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">${
    layer === 'plant' ? '' : ground(dark)
  }${layer === 'ground' ? '' : body}</svg>`;
}
