import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';

type EmptyStateCardProps = {
  icon: ComponentProps<typeof Feather>['name'];
  title: string;
  message: string;
  actionLabel?: string;
  actionIcon?: ComponentProps<typeof Feather>['name'];
  onAction?: () => void;
  actionTestID?: string;
  testID?: string;
  variant?: 'card' | 'embedded';
};

export function EmptyStateCard({
  icon,
  title,
  message,
  actionLabel,
  actionIcon = 'plus',
  onAction,
  actionTestID,
  testID,
  variant = 'card',
}: EmptyStateCardProps) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const embedded = variant === 'embedded';

  return (
    <View
      testID={testID}
      style={[
        compactCardStyle([styles.container, embedded ? styles.embedded : null]),
        {
          backgroundColor: embedded ? colors.background : colors.card,
          borderColor: colors.border,
          borderWidth: embedded ? 0 : 1,
        },
      ]}
    >
      <View style={[styles.iconBubble, embedded && styles.embeddedIcon, { backgroundColor: colors.accent }]}>
        <Feather
          name={icon}
          size={embedded ? 18 : 21}
          color={colors.accentForeground}
        />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.mutedForeground }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={[styles.action, { backgroundColor: colors.primary }]}
          testID={actionTestID ?? (testID ? `${testID}-action` : undefined)}
        >
          <Feather name={actionIcon} size={16} color={colors.primaryForeground} />
          <Text style={[styles.actionText, { color: colors.primaryForeground }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: CARD_SPACING.standard.padding,
    gap: CARD_SPACING.standard.gap,
    borderRadius: 16,
  },
  embedded: {
    padding: CARD_SPACING.inset.padding,
    gap: CARD_SPACING.inset.gap,
    borderRadius: 12,
  },
  iconBubble: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  embeddedIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
  },
  title: {
    fontSize: TEXT_SIZE.section,
    fontWeight: TEXT_WEIGHT.bold,
    textAlign: 'center',
  },
  message: {
    maxWidth: 300,
    fontSize: TEXT_SIZE.small,
    lineHeight: 18,
    textAlign: 'center',
  },
  action: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginTop: 2,
  },
  actionText: {
    fontSize: TEXT_SIZE.button,
    fontWeight: TEXT_WEIGHT.bold,
  },
});
