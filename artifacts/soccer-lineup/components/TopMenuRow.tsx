import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

/** Shared spacing and layout for a page's top-level menu choices. */
export function TopMenuRow({
  children,
  testID,
  style,
}: {
  children: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.row, style]} testID={testID}>
      {children}
    </View>
  );
}

const styles = {
  row: { flexDirection: 'row' as const, alignItems: 'stretch' as const, gap: 7 },
};
