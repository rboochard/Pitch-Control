import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { getInterfaceScaleFactor } from '@/constants/uiPreferences';
import { TEXT_SIZE } from '@/constants/typography';
import { getRatingColor, getRatingTrackColor, ratingScale } from '@/constants/ratingScale';
import type { AttributeKey } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { useSquadInterfaceScale } from '@/store/SquadContext';

export function RatingSlider({
  ratingKey, label, value, onChange,
}: {
  ratingKey: AttributeKey;
  label: string;
  value: number | null;
  onChange: (value: number) => void;
}) {
  const colors = useColors();
  const width = React.useRef(1);
  const callback = React.useRef(onChange);
  callback.current = onChange;
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => {
      const score = Math.round(event.nativeEvent.locationX / width.current * 20) * 5;
      callback.current(Math.max(1, Math.min(99, score)));
    },
    onPanResponderMove: (event) => {
      const score = Math.round(event.nativeEvent.locationX / width.current * 20) * 5;
      callback.current(Math.max(1, Math.min(99, score)));
    },
  }), []);
  return (
    <View
      {...responder.panHandlers}
      onLayout={(event) => { width.current = event.nativeEvent.layout.width; }}
      accessibilityRole="adjustable"
      accessibilityLabel={`${label} slider, five-point steps`}
      accessibilityValue={{ min: 1, max: 99, now: value ?? 50 }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => onChange(Math.max(1, Math.min(99,
        (value ?? 50) + (event.nativeEvent.actionName === 'increment' ? 5 : -5),
      )))}
      style={{ width: '72%', height: 32, alignSelf: 'center', justifyContent: 'center', marginBottom: 8 }}
      testID={`rating-slider-${ratingKey}`}
    >
      <View pointerEvents="none" style={{ height: 8, borderRadius: 5, backgroundColor: colors.secondary }}>
        <LinearGradient
          colors={ratingScale.colors.map((_, index) => getRatingTrackColor(ratingScale.stops[index])) as [string, string, ...string[]]}
          locations={[0, 0.33, 0.66, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 5, opacity: value === null ? 0.4 : 1 }]}
        />
        <View style={{ position: 'absolute', left: `${value ?? 50}%`, marginLeft: -9, top: -5, width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: ratingScale.text, backgroundColor: value === null ? colors.mutedForeground : getRatingColor(value) }} />
      </View>
    </View>
  );
}

export function RatingBadge({
  value,
  approximate = false,
  prominent = false,
  frameColor,
  testID,
}: {
  value: number | null;
  approximate?: boolean;
  prominent?: boolean;
  frameColor?: string;
  testID?: string;
}) {
  const colors = useColors();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const scoreBox = (
    <View
      style={{
        width: prominent ? 38 * interfaceScale : undefined,
        minWidth: prominent ? 38 * interfaceScale : 44,
        maxWidth: prominent ? 38 * interfaceScale : undefined,
        height: prominent ? 28 * interfaceScale : 30,
        paddingHorizontal: prominent ? 0 : 8,
        borderRadius: prominent ? 7 * interfaceScale : 7,
        borderWidth: 0,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: value === null ? colors.secondary : getRatingColor(value),
      }}
      testID={testID}
    >
      <Text style={{ color: ratingScale.text, fontSize: prominent ? TEXT_SIZE.subsection : TEXT_SIZE.body, fontWeight: '800' }}>
        {value === null ? '—' : `${approximate ? '~' : ''}${value}`}
      </Text>
    </View>
  );

  if (!prominent) return scoreBox;

  return (
    <View
      style={{
        width: 42 * interfaceScale,
        height: 32 * interfaceScale,
        padding: 2 * interfaceScale,
        borderRadius: 10 * interfaceScale,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: frameColor ?? colors.secondary,
      }}
      testID={testID ? `${testID}-frame` : undefined}
    >
      {scoreBox}
    </View>
  );
}
