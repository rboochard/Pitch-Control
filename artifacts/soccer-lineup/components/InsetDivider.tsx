import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/hooks/useColors';

type Props = {
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function InsetDivider({ testID, style }: Props) {
  const colors = useColors();

  return (
    <View
      accessible={false}
      style={[styles.line, { backgroundColor: colors.border }, style]}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  line: {
    width: '62%',
    height: StyleSheet.hairlineWidth,
    alignSelf: 'center',
    opacity: 0.5,
    marginVertical: 2,
  },
});
