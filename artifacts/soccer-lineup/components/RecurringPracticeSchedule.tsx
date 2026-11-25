import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { DateTimePickerButton } from '@/components/DateTimePickerButton';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { generatePracticeDates, localPracticeDate } from '@/data/practices';
import { formatIsoDate, type AppDateFormat } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';

const WEEKDAYS = [
  { value: 0, short: 'Sun', full: 'Sunday' },
  { value: 1, short: 'Mon', full: 'Monday' },
  { value: 2, short: 'Tue', full: 'Tuesday' },
  { value: 3, short: 'Wed', full: 'Wednesday' },
  { value: 4, short: 'Thu', full: 'Thursday' },
  { value: 5, short: 'Fri', full: 'Friday' },
  { value: 6, short: 'Sat', full: 'Saturday' },
];

function pickerDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date();
}

function formatTime(time: string | null): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function RecurringPracticeSchedule({
  visible,
  dateFormat,
  onCancel,
  onCreate,
}: {
  visible: boolean;
  dateFormat: AppDateFormat;
  onCancel: () => void;
  onCreate: (dates: string[], time: string | null) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const today = useMemo(() => localPracticeDate(), []);
  const defaultEnd = useMemo(() => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() + 28);
    return localPracticeDate(date);
  }, [today]);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [time, setTime] = useState<string | null>(null);
  const dates = useMemo(
    () => generatePracticeDates(startDate, endDate, weekdays),
    [startDate, endDate, weekdays],
  );
  const toggleWeekday = (day: number) => {
    setWeekdays((current) => current.includes(day)
      ? current.filter((value) => value !== day)
      : [...current, day].sort((first, second) => first - second));
  };
  const changeTime = (value: Date) => {
    setTime(`${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.scrim, { backgroundColor: MODAL_SCRIM_COLOR }]}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              maxHeight: Math.max(360, height - insets.top - insets.bottom - 24),
            },
          ]}
          testID="practice-schedule-modal"
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerCopy}>
              <Text style={[styles.kicker, { color: colors.primary }]}>PRACTICE SCHEDULE</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>Repeat by weekday</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close repeating practice setup"
              onPress={onCancel}
              style={styles.closeButton}
              testID="practice-schedule-close"
            >
              <Feather name="x" size={21} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <View style={styles.content}>
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>
              Choose the days and date range. Each practice is created once and can be edited separately.
            </Text>
            <View style={styles.dateRow}>
              <View style={styles.dateField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>START DATE</Text>
                <DateTimePickerButton
                  value={pickerDate(startDate)}
                  mode="date"
                  label="Choose first practice date"
                  onSelect={(date) => setStartDate(localPracticeDate(date))}
                  displayValue={formatIsoDate(startDate, dateFormat)}
                  testID="practice-schedule-start"
                />
              </View>
              <View style={styles.dateField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>END DATE</Text>
                <DateTimePickerButton
                  value={pickerDate(endDate)}
                  mode="date"
                  label="Choose last practice date"
                  onSelect={(date) => setEndDate(localPracticeDate(date))}
                  displayValue={formatIsoDate(endDate, dateFormat)}
                  testID="practice-schedule-end"
                />
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>REPEAT ON</Text>
            <View style={styles.weekdayGrid}>
              {WEEKDAYS.map((day) => {
                const selected = weekdays.includes(day.value);
                return (
                  <Pressable
                    key={day.value}
                    accessibilityRole="button"
                    accessibilityLabel={day.full}
                    accessibilityState={{ selected }}
                    onPress={() => toggleWeekday(day.value)}
                    style={[
                      styles.weekday,
                      {
                        backgroundColor: selected ? colors.primary : colors.secondary,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`practice-schedule-day-${day.value}`}
                  >
                    <Text style={[
                      styles.weekdayText,
                      { color: selected ? colors.primaryForeground : colors.foreground },
                    ]}>
                      {day.short}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.timeSection}>
              <View style={styles.timeCopy}>
                <Text style={[styles.timeTitle, { color: colors.foreground }]}>Time</Text>
                <Text style={[styles.helper, { color: colors.mutedForeground }]}>
                  Optional; leave blank for an all-day entry.
                </Text>
              </View>
              {time ? (
                <View style={styles.timeActions}>
                  <DateTimePickerButton
                    value={pickerDate(startDate)}
                    mode="time"
                    label="Change practice time"
                    onSelect={changeTime}
                    displayValue={formatTime(time)}
                    testID="practice-schedule-time"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove practice time"
                    onPress={() => setTime(null)}
                    style={styles.removeTime}
                    testID="practice-schedule-clear-time"
                  >
                    <Feather name="x" size={16} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setTime('17:00')}
                  style={[styles.addTime, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="practice-schedule-add-time"
                >
                  <Feather name="clock" size={15} color={colors.primary} />
                  <Text style={[styles.addTimeText, { color: colors.foreground }]}>Add time</Text>
                </Pressable>
              )}
            </View>

            <Text style={[styles.preview, { color: colors.mutedForeground }]} testID="practice-schedule-preview">
              {dates.length
                ? `${dates.length} practice${dates.length === 1 ? '' : 's'} scheduled`
                : 'Choose at least one weekday and a valid date range.'}
            </Text>
          </View>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={[styles.footerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-schedule-cancel"
            >
              <Text style={[styles.footerText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!dates.length}
              onPress={() => onCreate(dates, time)}
              style={[
                styles.footerButton,
                styles.createButton,
                { backgroundColor: colors.primary, opacity: dates.length ? 1 : 0.5 },
              ]}
              testID="practice-schedule-create"
            >
              <Feather name="check" size={16} color={colors.primaryForeground} />
              <Text style={[styles.footerText, { color: colors.primaryForeground }]}>Schedule practices</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  dialog: { width: '100%', maxWidth: 560, borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, paddingHorizontal: 18, paddingVertical: 14 },
  headerCopy: { flex: 1, gap: 3 },
  kicker: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: 1.1 },
  title: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  closeButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  content: { padding: CARD_SPACING.compact.padding, gap: 12 },
  helper: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  dateRow: { flexDirection: 'row', gap: 9 },
  dateField: { flex: 1, minWidth: 0, gap: 5 },
  fieldLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  weekdayGrid: { flexDirection: 'row', gap: 6 },
  weekday: { flex: 1, minWidth: 0, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 2 },
  weekdayText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  timeSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  timeCopy: { flex: 1, gap: 2 },
  timeTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  timeActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  removeTime: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  addTime: { minHeight: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  addTimeText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  preview: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  footer: { borderTopWidth: 1, padding: 12, flexDirection: 'row', gap: 9 },
  footerButton: { minHeight: 42, flex: 1, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7, paddingHorizontal: 9 },
  createButton: { borderColor: 'transparent' },
  footerText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
