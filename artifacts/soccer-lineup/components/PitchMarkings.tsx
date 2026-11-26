import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

export const PITCH_WIDTH = 68;
export const PITCH_LENGTH = 105;
export const PITCH_ASPECT_RATIO = PITCH_WIDTH / PITCH_LENGTH;

export type PitchSize = { width: number; height: number };

export function PitchMarkings({
  color,
  backgroundColor,
  landscape = false,
  testID,
}: {
  color: string;
  backgroundColor?: string;
  landscape?: boolean;
  testID: string;
}) {
  const lineProps = {
    fill: 'none' as const,
    stroke: color,
    strokeOpacity: 0.58,
    strokeWidth: 0.28,
  };

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={landscape
        ? `0 0 ${PITCH_LENGTH} ${PITCH_WIDTH}`
        : `0 0 ${PITCH_WIDTH} ${PITCH_LENGTH}`}
      preserveAspectRatio="none"
      style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
      testID={testID}
    >
      <G transform={landscape ? 'matrix(0 -1 1 0 0 68)' : undefined}>
        <Rect
          x="1"
          y="1"
          width="66"
          height="103"
          rx="1.3"
          fill={backgroundColor ?? 'none'}
          stroke={color}
          strokeOpacity={0.58}
          strokeWidth="0.28"
        />
        <Path d="M1 52.5 H67" {...lineProps} />
        <Circle cx="34" cy="52.5" r="9.15" {...lineProps} />
        <Circle cx="34" cy="52.5" r="0.3" fill={color} />

        {/* Penalty areas: 16.5m deep and 40.32m wide. */}
        <Path d="M13.84 1 V17.5 H54.16 V1" {...lineProps} />
        <Path d="M13.84 104 V87.5 H54.16 V104" {...lineProps} />

        {/* Six-yard goal areas: 5.5m deep and 18.32m wide. */}
        <Path d="M24.84 1 V6.5 H43.16 V1" {...lineProps} />
        <Path d="M24.84 104 V98.5 H43.16 V104" {...lineProps} />

        {/* Penalty arcs show only the part outside each penalty area. */}
        <Path
          d="M26.69 17.5 A9.15 9.15 0 0 0 41.31 17.5"
          {...lineProps}
          testID={`${testID}-top-penalty-arc`}
        />
        <Path
          d="M26.69 87.5 A9.15 9.15 0 0 1 41.31 87.5"
          {...lineProps}
          testID={`${testID}-bottom-penalty-arc`}
        />

        <Circle cx="34" cy="12" r="0.3" fill={color} />
        <Circle cx="34" cy="93" r="0.3" fill={color} />
      </G>
    </Svg>
  );
}
