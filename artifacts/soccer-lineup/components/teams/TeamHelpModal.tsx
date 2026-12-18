import React from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { styles } from './teamManagerStyles';

export function TeamHelpModal({
  visible,
  helpContent,
  helpText,
  colors,
  onClose,
}: {
  visible: boolean;
  helpContent: { title: string; text: string } | null;
  helpText: string | undefined;
  colors: ReturnType<typeof useColors>;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.helpOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help"
          onPress={onClose} style={StyleSheet.absoluteFill} testID="team-help-backdrop" />
        <View accessibilityViewIsModal
          style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.helpHeader}>
            <Text style={[styles.title, { color: colors.foreground }]}>{helpContent ? titleCaseHeader(helpContent.title) : ''}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close help"
              onPress={onClose} hitSlop={8} style={styles.helpClose}
              testID="team-help-close">
              <Feather name="x" size={20} color={colors.foreground} />
            </Pressable>
          </View>
          <Text style={[styles.helpText, { color: colors.foreground }]}>{helpText}</Text>
        </View>
      </View>
    </Modal>
  );
}
