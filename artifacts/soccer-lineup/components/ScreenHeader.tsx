import { useState, type ComponentProps, type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import { Platform, Pressable as NativePressable, StyleSheet, useWindowDimensions, View } from 'react-native';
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
  /** Team and season breadcrumb. It sits under the title in portrait and beside
   * it in landscape, where screen height is short. */
  context?: ReactNode;
  brandOffsetY?: number;
  navigationMenu?: boolean;
};

export function ScreenContextRow({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const compact = isCompactHeader(width, height);
  return (
    <View style={[styles.contextRow, compact && styles.contextRowCompact]} testID="screen-context-row">
      {children}
    </View>
  );
}

export function ScreenHeaderContextGroup({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const compact = isCompactHeader(width, height);
  return (
    <View style={[styles.headerContextGroup, compact && styles.headerContextGroupCompact]}>
      {children}
    </View>
  );
}

/**
 * A landscape phone has little height, so its header gives a shorter title and a
 * tighter stack. Portrait keeps the full header.
 */
function isCompactHeader(width: number, height: number): boolean {
  return width > height;
}

/**
 * One header action button for every page. The filled version adds a record;
 * the outline version is for a softer action such as Link.
 */
export function ScreenHeaderActionButton({
  label,
  onPress,
  testID,
  disabled = false,
  icon = 'plus',
  variant = 'filled',
}: {
  label: string;
  onPress: () => void;
  testID: string;
  disabled?: boolean;
  icon?: ComponentProps<typeof Feather>['name'];
  variant?: 'filled' | 'outline';
}) {
  const colors = useColors();
  const filled = variant === 'filled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.actionButton,
        filled
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
        { opacity: disabled ? 0.55 : 1 },
      ]}
      testID={testID}
    >
      <Feather
        name={icon}
        size={filled ? 19 : 17}
        color={filled ? colors.primaryForeground : colors.primary}
      />
      <Text style={[
        styles.actionButtonText,
        { color: filled ? colors.primaryForeground : colors.foreground },
      ]}>{label}</Text>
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
  context,
  brandOffsetY = 4,
  navigationMenu = true,
}: ScreenHeaderProps) {
  const colors = useColors();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const headerTitle = titleCaseHeader(title);
  const { width, height } = useWindowDimensions();
  const compact = isCompactHeader(width, height);
  // Only move the breadcrumb beside the title when the row has room for both.
  const contextInline = compact && width >= 760;

  return (
    <View style={styles.headerStack}>
      <View style={[styles.row, compact && styles.rowCompact]} testID="screen-header">
        <View style={[styles.leftAction, compact && styles.actionCompact]}>
          {leftAction ?? <ScreenHeaderBackButton />}
        </View>
        <View style={styles.copy}>
          <Text
            style={[
              styles.brand,
              compact && styles.brandCompact,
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
              <Text style={[styles.title, compact && styles.titleCompact, { color: colors.foreground }]} testID="screen-header-title">
                {headerTitle}
              </Text>
              <Feather name="chevron-down" size={compact ? 14 : 16} color={colors.mutedForeground} />
            </NativePressable>
          ) : (
            <Text style={[styles.title, compact && styles.titleCompact, { color: colors.foreground }]} testID="screen-header-title">
              {headerTitle}
            </Text>
          )}
          {subtitle ? <View style={[styles.subtitle, compact && styles.subtitleCompact]}>{subtitle}</View> : null}
        </View>
        {context && contextInline ? <View style={styles.contextInline}>{context}</View> : null}
        {rightAction ? (
          <View style={[styles.rightAction, compact && styles.actionCompact]} testID="screen-header-actions">
            {rightAction}
          </View>
        ) : null}
        {navigationMenu ? (
          <NavigationMenuSheet visible={navigationOpen} onClose={() => setNavigationOpen(false)} />
        ) : null}
      </View>
    {context && !contextInline ? <View style={styles.contextBelow}>{context}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerStack: { width: '100%' },
  row: {
    width: '100%',
    minHeight: SCREEN_HEADER_ROW_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rowCompact: { minHeight: 41, gap: 8 },
  headerContextGroup: { gap: 6 },
  headerContextGroupCompact: { gap: 4 },
  leftAction: { marginTop: 14, flexShrink: 0 },
  actionCompact: { marginTop: 2 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  rightAction: { marginTop: 14, flexShrink: 0 },
  brand: {
    fontSize: TEXT_SIZE.caption,
    lineHeight: 14,
    fontWeight: TEXT_WEIGHT.heavy,
    letterSpacing: 1.5,
  },
  brandCompact: { fontSize: 9, lineHeight: 10, letterSpacing: 1.2 },
  title: {
    fontSize: TEXT_SIZE.page,
    lineHeight: 34,
    fontWeight: TEXT_WEIGHT.heavy,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  titleCompact: { fontSize: 22, lineHeight: 26, marginTop: 0 },
  titleControl: { minHeight: 36, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  subtitle: { minWidth: 0, marginTop: 5 },
  subtitleCompact: { marginTop: 2 },
  contextRow: { width: '100%', marginVertical: 3 },
  contextRowCompact: { width: 'auto', marginVertical: 0, flexShrink: 1 },
  contextInline: { flexGrow: 1, flexShrink: 1, minWidth: 0, alignSelf: 'center' },
  // Portrait keeps the gap the page stack gave the row before it moved inside
  // the header.
  contextBelow: { width: '100%', marginTop: 6 },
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
