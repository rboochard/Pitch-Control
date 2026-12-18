import { Feather } from '@expo/vector-icons';
import { Modal, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import type { GameDayMatch, MatchStatus } from '@/data/gameday';
import type { useColors } from '@/hooks/useColors';
import { matchPeriodChoices, matchPeriodOptionLabel } from './gamedayHelpers';
import { styles } from './gamedayStyles';

export function ClockEditModal({
  visible,
  activeMatch,
  colors,
  onClose,
  minutesDraft,
  onMinutesChange,
  secondsDraft,
  onSecondsChange,
  periodDraft,
  onPeriodChange,
  suggestedPeriod,
  onReset,
  onSave,
}: {
  visible: boolean;
  activeMatch: GameDayMatch | null;
  colors: ReturnType<typeof useColors>;
  onClose: () => void;
  minutesDraft: string;
  onMinutesChange: (value: string) => void;
  secondsDraft: string;
  onSecondsChange: (value: string) => void;
  periodDraft: MatchStatus;
  onPeriodChange: (status: MatchStatus) => void;
  suggestedPeriod: MatchStatus | null;
  onReset: () => void;
  onSave: (elapsedSeconds: number, period: MatchStatus) => void;
}) {
  return (
    <Modal
      visible={visible && !!activeMatch}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.clockEditOverlay}>
        <View style={[styles.clockEditSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Set match time</Text>
            <Pressable accessibilityLabel="Close time editor" onPress={onClose} hitSlop={8}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.clockEditInputs}>
            <View style={styles.clockEditField}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Minutes</Text>
              <TextInput
                value={minutesDraft}
                onChangeText={(value) => onMinutesChange(value.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad"
                maxLength={4}
                selectTextOnFocus
                style={[styles.clockInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                testID="gameday-clock-minutes"
              />
            </View>
            <Text style={[styles.clockSeparator, { color: colors.foreground }]}>:</Text>
            <View style={styles.clockEditField}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Seconds</Text>
              <TextInput
                value={secondsDraft}
                onChangeText={(value) => onSecondsChange(value.replace(/\D/g, '').slice(0, 2))}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                style={[styles.clockInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                testID="gameday-clock-seconds"
              />
            </View>
          </View>
          {activeMatch?.status !== 'scheduled' && activeMatch ? (
            <View style={styles.clockPeriodEditor} testID="gameday-clock-period-editor">
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                Match stage
              </Text>
              <View style={styles.clockPeriodChoices}>
                {matchPeriodChoices(activeMatch.periodFormat, activeMatch.status !== 'ended').map((option) => {
                  const selected = periodDraft === option.status;
                  const palette = submenuChoicePalette(colors, selected);
                  return (
                    <Pressable
                      key={option.status}
                      accessibilityRole="button"
                      accessibilityLabel={option.label}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        onPeriodChange(option.status);
                        if (option.status === 'scheduled') {
                          onMinutesChange('0');
                          onSecondsChange('00');
                        }
                      }}
                      style={[
                        styles.clockPeriodChoice,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`gameday-clock-period-${option.status}`}
                    >
                      <Text style={[styles.displayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {periodDraft === 'scheduled' ? (
                <Text
                  style={[styles.body, { color: colors.mutedForeground }]}
                  testID="gameday-pregame-reset-hint"
                >
                  Resets the clock to 0:00. Recorded events and the score stay saved.
                </Text>
              ) : suggestedPeriod && suggestedPeriod !== periodDraft ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onPeriodChange(suggestedPeriod)}
                  style={[styles.clockPeriodSuggestion, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}
                  testID="gameday-clock-use-suggested-period"
                >
                  <Feather name="corner-down-right" size={14} color={colors.primary} />
                  <Text style={[styles.displayChoiceText, { color: colors.primary }]}>
                    Time suggests {matchPeriodOptionLabel(suggestedPeriod, activeMatch.periodFormat)} · Use
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : activeMatch ? (
            <Text style={[styles.body, { color: colors.mutedForeground }]}>The period is selected when the match starts.</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={onReset}
            style={[styles.clockResetButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            testID="gameday-clock-reset"
          >
            <Feather name="rotate-ccw" size={15} color={colors.foreground} />
            <Text style={[styles.actionButtonText, { color: colors.foreground }]}>Reset to 0:00</Text>
          </Pressable>
          <View style={styles.clockEditActions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={[styles.periodOption, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            >
              <Text style={[styles.periodOptionText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const minutes = Math.max(0, Math.min(1440, Number(minutesDraft) || 0));
                const seconds = Math.max(0, Math.min(59, Number(secondsDraft) || 0));
                const elapsedSeconds = periodDraft === 'scheduled' ? 0 : minutes * 60 + seconds;
                onSave(elapsedSeconds, periodDraft);
              }}
              style={[styles.periodOption, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              testID="gameday-clock-save"
            >
              <Text style={[styles.periodOptionText, { color: colors.primaryForeground }]}>Save time</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
