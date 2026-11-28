import { Feather } from '@expo/vector-icons';
import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

type WideControlPaneContextValue = {
  visible: boolean;
  setVisible: (visible: boolean) => void;
};

const WideControlPaneContext = createContext<WideControlPaneContextValue | null>(null);

export function WideControlPaneProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const value = useMemo(() => ({ visible, setVisible }), [visible]);

  return (
    <WideControlPaneContext.Provider value={value}>
      {children}
    </WideControlPaneContext.Provider>
  );
}

export function useWideControlPane() {
  const context = useContext(WideControlPaneContext);
  if (!context) {
    throw new Error('useWideControlPane must be used within WideControlPaneProvider');
  }
  return context;
}

export function WideControlPaneToggle({
  visible,
  onToggle,
  testID,
}: {
  visible: boolean;
  onToggle: () => void;
  testID: string;
}) {
  const colors = useColors();
  const label = visible ? 'Hide controls' : 'Show controls';

  return (
    <View style={[styles.wrapper, visible && styles.visibleWrapper]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={visible
          ? 'Hides the control pane to give the page content more room.'
          : 'Shows the page controls again.'}
        accessibilityState={{ expanded: visible }}
        aria-expanded={visible}
        onPress={onToggle}
        style={[
          styles.button,
          { backgroundColor: colors.secondary, borderColor: colors.border },
        ]}
        testID={testID}
      >
        <Feather
          name={visible ? 'chevron-left' : 'chevron-right'}
          size={15}
          color={colors.foreground}
        />
        <Text numberOfLines={1} style={[styles.label, { color: colors.foreground }]}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignSelf: 'flex-start' },
  visibleWrapper: { width: '100%', alignItems: 'flex-end' },
  button: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
});
