import Svg, { Path } from 'react-native-svg';

export const LEFT_LEAF =
  'M101 86 C58 80 22 126 26 184 C29 218 64 228 92 208 C106 196 106 150 101 86 Z';
export const RIGHT_LEAF =
  'M119 86 C162 80 198 126 194 184 C191 218 156 228 128 208 C114 196 114 150 119 86 Z';
const AIRWAY =
  'M110 22 L110 76 M110 76 Q106 82 101 90 Q86 140 66 196 M110 76 Q114 82 119 90 Q134 140 154 196';
const VEINS =
  'M92 120 L66 126 M86 150 L56 160 M80 178 L54 192 M128 120 L154 126 M134 150 L164 160 M140 178 L166 192';

/** The lungs-made-of-leaves mark, drawn in the layers each slide needs. */
export function LungLeaves({
  left,
  right,
  airway = false,
  veins = false,
}: {
  left?: string;
  right?: string;
  airway?: boolean;
  veins?: boolean;
}) {
  return (
    <Svg width={220} height={240} viewBox='0 0 220 240'>
      {left && <Path d={LEFT_LEAF} fill={left} />}
      {right && <Path d={RIGHT_LEAF} fill={right} />}
      {airway && (
        <Path
          d={AIRWAY}
          fill='none'
          stroke='#1F5A47'
          strokeLinecap='round'
          strokeWidth={5}
        />
      )}
      {veins && (
        <Path
          d={VEINS}
          fill='none'
          opacity={0.7}
          stroke='#1F5A47'
          strokeLinecap='round'
          strokeWidth={3}
        />
      )}
    </Svg>
  );
}
