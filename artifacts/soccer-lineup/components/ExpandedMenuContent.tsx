import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/hooks/useColors';

type Props = {
  children: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  insetContent?: boolean;
};

export function ExpandedMenuContent({ children, testID, style, insetContent = false }: Props) {
  const colors = useColors();

  return (
    <View style={[styles.group, style]} testID={testID}>
      {insetContent ? (
        <View style={styles.contentInset} testID={testID ? `${testID}-inset` : undefined}>
          {children}
        </View>
      ) : children}
      <View
        accessible={false}
        style={[styles.divider, { backgroundColor: colors.mutedForeground }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { width: '100%', alignSelf: 'stretch', gap: 12 },
  contentInset: { alignSelf: 'stretch', paddingHorizontal: 12 },
  divider: { height: 1, opacity: 0.35 },
});
