import { Feather } from '@expo/vector-icons';
import React from 'react';
import { FlatList, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { selectableCardPalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import { formatIsoDate } from '@/data/dateFormat';
import { type PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { attendanceSummary, formatPracticeTime } from './practicesModel';
import { styles } from './practicesStyles';

export function ProgressFilterDropdown({
  title,
  value,
  selectedValue,
  options,
  expanded,
  onToggle,
  onSelect,
  testID,
}: {
  title: string;
  value: string;
  selectedValue: string;
  options: { value: string; label: string }[];
  expanded: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.filterDropdownGroup}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${value}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        aria-controls={`${testID}-options`}
        onPress={onToggle}
        style={[
          styles.filterDropdownButton,
          {
            backgroundColor: expanded ? colors.secondary : colors.card,
            borderColor: expanded ? colors.primary : colors.border,
          },
        ]}
        testID={`${testID}-toggle`}
      >
        <View style={styles.filterDropdownCopy}>
          <Text style={[styles.filterDropdownTitle, { color: colors.mutedForeground }]}>{title}</Text>
          <Text numberOfLines={1} style={[styles.filterDropdownValue, { color: colors.foreground }]}>{value}</Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.mutedForeground} />
      </Pressable>
      {expanded ? (
        <ScrollView
          style={[styles.filterOptionList, { backgroundColor: colors.card, borderColor: colors.border }]}
          contentContainerStyle={styles.filterOptionListContent}
          nativeID={`${testID}-options`}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          testID={`${testID}-options`}
        >
          {options.map((option) => {
            const selected = option.value === selectedValue;
            const palette = submenuChoicePalette(colors, selected);
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => onSelect(option.value)}
                style={[
                  styles.filterOption,
                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                ]}
                testID={`${testID}-${option.value}`}
              >
                <Text numberOfLines={1} style={[styles.filterOptionText, { color: palette.textColor }]}>
                  {option.label}
                </Text>
                {selected ? <Feather name="check" size={15} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

export function PracticeSelector({
  sessions,
  selectedSessionId,
  dateFormat,
  wideLayout,
  expanded,
  onExpandedChange,
  showTrigger = true,
  inlinePicker = false,
  onComplete,
  onSelect,
}: {
  sessions: PracticeSession[];
  selectedSessionId: string | null;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  wideLayout: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  showTrigger?: boolean;
  inlinePicker?: boolean;
  onComplete?: () => void;
  onSelect: (sessionId: string | null) => void;
}) {
  const colors = useColors();
  const selectedSession = sessions.find((session) => session.id === selectedSessionId) ?? null;
  const palette = submenuTogglePalette(colors, expanded);
  const selectorSummary = selectedSession
    ? `${formatIsoDate(selectedSession.date, dateFormat)} · ${selectedSession.title.trim() || 'Practice'}`
    : `All practices · ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`;

  const choose = (sessionId: string | null) => {
    onSelect(sessionId);
    if (inlinePicker) onComplete?.();
    else onExpandedChange(false);
  };
  const renderOption = (session: PracticeSession | null) => {
    const selected = (session?.id ?? null) === selectedSessionId;
    const optionPalette = selectableCardPalette(colors, selected);
    const label = session
      ? `${formatIsoDate(session.date, dateFormat)} · ${session.title.trim() || 'Practice'}`
      : 'All practices';
    const summary = session
      ? `${session.time ? `${formatPracticeTime(session.time)} · ` : ''}${attendanceSummary(session)}${session.drills.length ? ` · ${session.drills.length} ${session.drills.length === 1 ? 'drill' : 'drills'}` : ''}`
      : 'Show every practice in Sessions and Progress';
    return (
      <Pressable
        key={session?.id ?? 'all-practices'}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        aria-pressed={selected}
        onPress={() => choose(session?.id ?? null)}
        style={[
          styles.practiceSelectorOption,
          { backgroundColor: optionPalette.backgroundColor, borderColor: optionPalette.borderColor },
        ]}
        testID={session ? `practice-selector-option-${session.id}` : 'practice-selector-option-all'}
      >
        <View style={styles.selectorCopy}>
          <Text numberOfLines={1} style={[styles.practiceSelectorOptionTitle, { color: colors.foreground }]}>
            {label}
          </Text>
          <Text numberOfLines={1} style={[styles.helperText, { color: colors.mutedForeground }]}>
            {summary}
          </Text>
        </View>
        {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
      </Pressable>
    );
  };

  const optionList = (
    <FlatList
      {...VIRTUALIZED_LIST_PROPS}
      style={styles.practiceSelectorOptions}
      contentContainerStyle={styles.practiceSelectorOptionsContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      data={[null, ...sessions]}
      keyExtractor={(session) => session?.id ?? 'all-practices'}
      renderItem={({ item }) => renderOption(item)}
    />
  );

  if (inlinePicker) return optionList;

  return (
    <>
      {showTrigger ? (
        <View
          style={[styles.practiceSelector, wideLayout && styles.practiceSelectorWide]}
          testID="practice-selector-row"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Select practice. ${selectorSummary}`}
            accessibilityState={{ expanded }}
            aria-expanded={expanded}
            aria-controls="practice-selector-sheet"
            onPress={() => onExpandedChange(!expanded)}
            style={[
              styles.practiceSelectorButton,
              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}
            testID="practice-selector-toggle"
          >
            <Feather name="calendar" size={18} color={palette.iconColor} />
            <View style={styles.selectorCopy}>
              <Text style={[styles.practiceSelectorTitle, { color: colors.foreground }]}>Practice</Text>
              <Text numberOfLines={1} style={[styles.practiceSelectorSummary, { color: colors.mutedForeground }]}>
                {selectorSummary}
              </Text>
            </View>
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={palette.chevronColor} />
          </Pressable>
        </View>
      ) : null}
      <Modal visible={expanded} transparent animationType="fade" onRequestClose={() => onExpandedChange(false)}>
        <View style={styles.practiceSelectorOverlay}>
          <Pressable
            accessibilityLabel="Close practice selector"
            onPress={() => onExpandedChange(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            nativeID="practice-selector-sheet"
            accessibilityViewIsModal
            style={[styles.practiceSelectorSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
            testID="practice-selector-sheet"
          >
            <View style={styles.practiceSelectorHeader}>
              <View style={styles.selectorCopy}>
                <Text style={[styles.practiceSelectorHeading, { color: colors.foreground }]}>Select a practice</Text>
                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                  Filter Sessions and Progress.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close practice selector"
                onPress={() => onExpandedChange(false)}
                hitSlop={8}
                style={styles.practiceSelectorClose}
                testID="practice-selector-close"
              >
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            {optionList}
          </View>
        </View>
      </Modal>
    </>
  );
}

