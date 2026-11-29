import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, Text as NativeText, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

export function HelpQuestionMark({ size = 17 }: { size?: number }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.secondary,
          borderColor: colors.border,
          pointerEvents: 'none',
        },
      ]}
    >
      <NativeText
        allowFontScaling={false}
        style={[styles.markText, { color: colors.primary, fontSize: size * 0.62, lineHeight: size }]}
      >
        ?
      </NativeText>
    </View>
  );
}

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
      <NativeText
        allowFontScaling={false}
        accessibilityLabel={`Help: ${title}`}
        accessible
        onPress={(event) => {
          event.stopPropagation?.();
          setOpen((current) => !current);
        }}
        style={[
          styles.trigger,
          { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.primary },
        ]}
        testID={testID}
      >
        ?
      </NativeText>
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
            <Text style={[styles.message, { color: colors.foreground }]} testID={`${testID}-message`}>{message}</Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1,
    padding: 0,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: TEXT_WEIGHT.bold,
    lineHeight: 16,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  mark: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  markText: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    fontWeight: TEXT_WEIGHT.bold,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, padding: 16, borderWidth: 1, borderRadius: 14, gap: 8 },
  header: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { flex: 1, fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  message: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
