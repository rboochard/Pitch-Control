import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

type FootSide = 'left' | 'right';

function CleatSilhouette({
  side,
  color,
  letterColor,
}: {
  side: FootSide;
  color: string;
  letterColor: string;
}) {
  const mirrored = side === 'left';

  return (
    <Svg width={34} height={22} viewBox="0 0 68 44" accessibilityElementsHidden>
      <G transform={mirrored ? 'translate(68 0) scale(-1 1)' : undefined}>
        {/* A modern low-cut soccer boot seen directly from the side. */}
        <Path
          fill={color}
          d="M4 31c0-5 1-10 3-15l3-8c1-3 4-4 6-1l4 6c2 3 5 4 9 5l12 5c5 2 11 3 18 4 4 1 6 3 6 6 0 4-4 6-9 6H13c-6 0-9-3-9-8Z"
        />
        {/* Sole plate and studs are part of the silhouette, not a separate shoe badge. */}
        <Path
          fill={color}
          d="M7 36h55v4H49l-2 4h-5l-1-4H27l-2 4h-5l-1-4h-7l-2 3H6l1-7Z"
        />
      </G>
      <SvgText
        x={mirrored ? 57 : 11}
        y={31}
        fill={letterColor}
        fontSize={13}
        fontWeight="900"
        textAnchor="middle"
      >
        {mirrored ? 'L' : 'R'}
      </SvgText>
    </Svg>
  );
}

export function FootednessMarker({
  leftFoot,
  rightFoot,
}: {
  leftFoot: boolean;
  rightFoot: boolean;
}) {
  const colors = useColors();
  if (!leftFoot && !rightFoot) return null;

  const footLabel = leftFoot && rightFoot ? 'Both feet' : leftFoot ? 'Left foot' : 'Right foot';
  const renderCleat = (side: FootSide) => (
    <CleatSilhouette
      key={side}
      side={side}
      color={colors.primary}
      letterColor={colors.background}
    />
  );

  return (
    <View style={styles.group} accessible accessibilityRole="image" accessibilityLabel={footLabel}>
      {/* Paired boots face inward so both labelled heels remain on the outside edges. */}
      {rightFoot ? renderCleat('right') : null}
      {leftFoot ? renderCleat('left') : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
});
