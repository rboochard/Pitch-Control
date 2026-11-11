import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/hooks/useColors';

type Props = {
  children: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function ExpandedMenuContent({ children, testID, style }: Props) {
  const colors = useColors();

  return (
    <View style={[styles.group, style]} testID={testID}>
      {children}
      <View
        accessible={false}
        style={[styles.divider, { backgroundColor: colors.mutedForeground }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { width: '100%', alignSelf: 'stretch', gap: 12 },
  divider: { height: 1, opacity: 0.35 },
});
