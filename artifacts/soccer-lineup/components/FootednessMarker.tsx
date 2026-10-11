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
    <Svg width={34} height={22} viewBox="0 0 100 56" accessibilityElementsHidden>
      <G transform={mirrored ? 'translate(100 0) scale(-1 1)' : undefined}>
        {/* Low-cut outline follows the side-profile cleat in the user's reference. */}
        <Path
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinejoin="round"
          d="M8 8Q10 7 12 13Q17 24 30 16L37 10Q40 8 45 11C56 17 73 23 89 27Q97 29 96 35Q95 39 89 40L86 47L81 48L79 42L68 42L65 49L59 49L57 42L38 42L35 49L29 49L27 42L18 41L15 47L10 45L8 39Q4 25 8 8Z"
        />
        <Path
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          d="M8 36Q28 40 51 38L96 33M46 12L43 17M53 16L50 21M60 19L57 24M67 22L64 27M74 24L71 29"
        />
      </G>
      <SvgText
        x={mirrored ? 59 : 41}
        y={36}
        fill={letterColor}
        fontSize={28}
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
      letterColor={colors.foreground}
    />
  );

  return (
    <View style={styles.group} accessible accessibilityRole="image" accessibilityLabel={footLabel}>
      {/* Heels meet in the middle; each toe points toward its corresponding side. */}
      {leftFoot ? renderCleat('left') : null}
      {rightFoot ? renderCleat('right') : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
});
