import { Feather } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { AppPressable as Pressable } from '@/components/AppControls';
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
  const railRef = useRef<View>(null);
  const [railCenterX, setRailCenterX] = useState<number | null>(null);
  const { height: viewportHeight, width: viewportWidth } = useWindowDimensions();
  const accessibilityLabel = visible ? 'Hide controls' : 'Show controls';
  const buttonWidth = visible ? 20 : 18;
  const buttonHeight = visible ? 48 : 34;
  const measureRail = useCallback(() => {
    if (Platform.OS !== 'web') return;
    railRef.current?.measureInWindow((x, _y, width) => {
      setRailCenterX(x + width / 2);
    });
  }, []);

  useEffect(() => {
    measureRail();
  }, [measureRail, visible, viewportHeight, viewportWidth]);

  const viewportCenteredButtonStyle = Platform.OS === 'web' && railCenterX !== null
    ? ({
      position: 'fixed',
      left: railCenterX - buttonWidth / 2,
      top: Math.max(0, (viewportHeight - buttonHeight) / 2),
      zIndex: 20,
    } as unknown as ViewStyle)
    : undefined;

  return (
    <View
      ref={railRef}
      onLayout={measureRail}
      style={[styles.rail, visible ? styles.expandedRail : styles.collapsedRail]}
    >
      {visible ? (
        <View style={[styles.track, { backgroundColor: colors.border }]} pointerEvents="none" />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={visible
          ? 'Hides the control pane to give the page content more room.'
          : 'Shows the page controls again.'}
        accessibilityState={{ expanded: visible }}
        aria-expanded={visible}
        onPress={onToggle}
        style={[
          styles.button,
          visible ? styles.expandedButton : styles.collapsedButton,
          viewportCenteredButtonStyle,
          { backgroundColor: colors.secondary, borderColor: colors.border },
        ]}
        hitSlop={8}
        testID={testID}
      >
        <Feather
          name={visible ? 'chevron-left' : 'chevron-right'}
          size={14}
          color={colors.foreground}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  expandedRail: {
    width: 0,
    alignSelf: 'stretch',
    marginHorizontal: -6,
  },
  collapsedRail: {
    width: 18,
    height: 40,
    alignSelf: 'flex-start',
    marginLeft: -12,
    marginRight: -12,
  },
  track: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    borderRadius: 1,
    transform: [{ translateX: -0.5 }],
  },
  button: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  },
  expandedButton: {
    width: 20,
    height: 48,
    borderRadius: 10,
  },
  collapsedButton: {
    width: 18,
    height: 34,
    borderRadius: 8,
  },
});
