import React, { createContext, useContext } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useColors } from '@/hooks/useColors';

// The menu rail's panel already adds a left and right inset to its content, so
// menu options inside it must not add the same inset again.
export const MenuPanelInsetContext = createContext(false);

type Props = {
  children: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  insetContent?: boolean;
};

export function ExpandedMenuContent({ children, testID, style, insetContent = false }: Props) {
  const colors = useColors();
  const insideMenuPanel = useContext(MenuPanelInsetContext);

  return (
    <View style={[styles.group, style]} testID={testID}>
      {insetContent ? (
        <View
          style={[styles.contentInset, insideMenuPanel && styles.contentInsetInMenuPanel]}
          testID={testID ? `${testID}-inset` : undefined}
        >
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
  contentInsetInMenuPanel: { paddingHorizontal: 0 },
  divider: { height: 1, opacity: 0.35 },
});
