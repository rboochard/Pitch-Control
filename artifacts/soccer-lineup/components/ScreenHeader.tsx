import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

export const SCREEN_STACK_GAP = 12;

type ScreenHeaderProps = {
  title: string;
  titleAction?: ReactNode;
  subtitle?: ReactNode;
  leftAction?: ReactNode;
  rightAction?: ReactNode;
  brandOffsetY?: number;
};

export function ScreenContextRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.contextRow, style]}>{children}</View>;
}

export function screenHeaderTopPadding(safeAreaTop: number): number {
  const safeTop = Platform.OS === 'web' ? 0 : safeAreaTop;
  const defaultTop = Platform.OS === 'web' ? 16 : safeAreaTop + 4;
  return Math.max(safeTop, defaultTop - 6);
}

export function ScreenHeader({
  title,
  titleAction,
  subtitle,
  leftAction,
  rightAction,
  brandOffsetY = 4,
}: ScreenHeaderProps) {
  const colors = useColors();

  return (
    <View style={styles.row}>
      {leftAction ? <View style={styles.leftAction}>{leftAction}</View> : null}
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
        <View style={styles.titleLine} testID="screen-header-title-line">
          <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
          {titleAction ? <View style={styles.titleAction}>{titleAction}</View> : null}
        </View>
        {subtitle ? <View style={styles.subtitle}>{subtitle}</View> : null}
      </View>
      {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  leftAction: { marginTop: 14, flexShrink: 0 },
  copy: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  titleAction: { alignSelf: 'center', flexShrink: 0 },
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
  subtitle: { minWidth: 0, marginTop: 5 },
  contextRow: { width: '100%', marginTop: -10 },
});
