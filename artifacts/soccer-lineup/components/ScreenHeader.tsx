import { useState, type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import { Platform, Pressable as NativePressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { NavigationMenuSheet } from '@/components/NavigationMenuSheet';

export const SCREEN_STACK_GAP = 12;
export const SCREEN_HEADER_ROW_MIN_HEIGHT = 55;

type ScreenHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  leftAction?: ReactNode;
  rightAction?: ReactNode;
  brandOffsetY?: number;
  navigationMenu?: boolean;
};

export function ScreenContextRow({ children }: { children: ReactNode }) {
  return <View style={styles.contextRow} testID="screen-context-row">{children}</View>;
}

export function ScreenHeaderContextGroup({ children }: { children: ReactNode }) {
  return <View style={styles.headerContextGroup}>{children}</View>;
}

export function ScreenHeaderActionButton({
  label,
  onPress,
  testID,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  testID: string;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.actionButton, { backgroundColor: colors.primary, opacity: disabled ? 0.55 : 1 }]}
      testID={testID}
    >
      <Feather name="plus" size={19} color={colors.primaryForeground} />
      <Text style={[styles.actionButtonText, { color: colors.primaryForeground }]}>{label}</Text>
    </Pressable>
  );
}

function ScreenHeaderBackButton() {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/team');
      }}
      hitSlop={8}
      style={styles.backButton}
      testID="page-back"
    >
      <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
    </Pressable>
  );
}

export function screenHeaderTopPadding(safeAreaTop: number): number {
  const safeTop = Platform.OS === 'web' ? 0 : safeAreaTop;
  const defaultTop = Platform.OS === 'web' ? 16 : safeAreaTop + 4;
  return Math.max(safeTop, defaultTop - 6);
}

export function ScreenHeader({
  title,
  subtitle,
  leftAction,
  rightAction,
  brandOffsetY = 4,
  navigationMenu = true,
}: ScreenHeaderProps) {
  const colors = useColors();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const headerTitle = titleCaseHeader(title);

  return (
    <View style={styles.row} testID="screen-header">
      <View style={styles.leftAction}>{leftAction ?? <ScreenHeaderBackButton />}</View>
      <View style={styles.copy}>
        <Text
          style={[
            styles.brand,
            brandOffsetY ? { transform: [{ translateY: brandOffsetY }] } : null,
            { color: colors.primary },
          ]}
        >
          PITCH CONTROL
        </Text>
        {navigationMenu ? (
          <NativePressable
            accessibilityRole="button"
            accessibilityLabel={`Open page navigation from ${headerTitle}`}
            accessibilityState={{ expanded: navigationOpen }}
            aria-expanded={navigationOpen}
            onPress={() => setNavigationOpen(true)}
            style={styles.titleControl}
            testID="open-navigation-menu"
          >
            <Text style={[styles.title, { color: colors.foreground }]} testID="screen-header-title">
              {headerTitle}
            </Text>
            <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
          </NativePressable>
        ) : (
          <Text style={[styles.title, { color: colors.foreground }]} testID="screen-header-title">
            {headerTitle}
          </Text>
        )}
        {subtitle ? <View style={styles.subtitle}>{subtitle}</View> : null}
      </View>
      {rightAction ? (
        <View style={styles.rightAction} testID="screen-header-actions">
          {rightAction}
        </View>
      ) : null}
      {navigationMenu ? (
        <NavigationMenuSheet visible={navigationOpen} onClose={() => setNavigationOpen(false)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    minHeight: SCREEN_HEADER_ROW_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  headerContextGroup: { gap: 6 },
  leftAction: { marginTop: 14, flexShrink: 0 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  rightAction: { marginTop: 14, flexShrink: 0 },
  brand: {
    fontSize: TEXT_SIZE.caption,
    lineHeight: 14,
    fontWeight: TEXT_WEIGHT.heavy,
    letterSpacing: 1.5,
  },
  title: {
    fontSize: TEXT_SIZE.page,
    lineHeight: 34,
    fontWeight: TEXT_WEIGHT.heavy,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  titleControl: { minHeight: 36, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  subtitle: { minWidth: 0, marginTop: 5 },
  contextRow: { width: '100%', marginVertical: 3 },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 41,
    borderRadius: 12,
  },
  actionButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
