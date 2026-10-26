import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

export function HelpTooltip({
  title,
  message,
  testID,
}: {
  title: string;
  message: string;
  testID: string;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);

  return (
    <>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`How it works: ${title}`}
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={() => setOpen((current) => !current)}
          hitSlop={6}
          style={styles.trigger}
          testID={testID}
        >
          <Feather name="info" size={15} color={colors.primary} />
          <Text style={[styles.triggerText, { color: colors.primary }]}>How it works</Text>
        </Pressable>
      </View>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss help"
            onPress={() => setOpen(false)}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: 0.82 }]}
            testID={`${testID}-backdrop`}
          />
          <View
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Close ${title} help`}
                onPress={() => setOpen(false)}
                hitSlop={8}
                style={styles.close}
                testID={`${testID}-close`}
              >
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.message, { color: colors.foreground }]}>{message}</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', minHeight: 36, justifyContent: 'center', marginVertical: 3 },
  trigger: { minHeight: 36, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  triggerText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, padding: 16, borderWidth: 1, borderRadius: 14, gap: 8 },
  header: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { flex: 1, fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  message: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
