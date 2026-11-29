import React, { useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { DateTimePickerButton } from '@/components/DateTimePickerButton';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { CATEGORY_LABELS, RATING_ATTRIBUTES, type AttributeKey, type Player, type RatingCategory } from '@/data/squad';
import {
  PRACTICE_ATTENDANCE_OPTIONS,
  PRACTICE_SKILL_RATINGS,
  createPracticeId,
  localPracticeDate,
  skillLabelForPractice,
  type PracticeAttendanceStatus,
  type PracticeDrill,
  type PracticeSession,
} from '@/data/practices';
import { formatIsoDate } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { isWideWorkspace } from '@/constants/responsive';
import { useSquad } from '@/store/SquadContext';

function cloneSession(session: PracticeSession): PracticeSession {
  return {
    ...session,
    attendance: session.attendance.map((entry) => ({ ...entry })),
    drills: session.drills.map((drill) => ({ ...drill, skillKeys: [...drill.skillKeys] })),
    observations: session.observations.map((observation) => ({ ...observation })),
  };
}

function formatPracticeTime(time: string | null): string {
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return '';
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatRecordedTime(recordedAt: string): string {
  const date = new Date(recordedAt);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function SectionCard({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
        {trailing}
      </View>
      {children}
    </View>
  );
}

function AttendanceRow({
  name,
  jerseyNumber,
  status,
  onChange,
}: {
  name: string;
  jerseyNumber: string;
  status: PracticeAttendanceStatus | null;
  onChange: (status: PracticeAttendanceStatus) => void;
}) {
  const colors = useColors();
  const icons: Record<PracticeAttendanceStatus, 'check' | 'x' | 'clock'> = {
    present: 'check',
    absent: 'x',
    excused: 'clock',
  };
  return (
    <View style={[styles.attendanceRow, { borderBottomColor: colors.border }]}>
      <View style={styles.playerCopy}>
        {jerseyNumber ? (
          <Text style={[styles.jersey, { color: colors.primary }]}>#{jerseyNumber}</Text>
        ) : null}
        <Text numberOfLines={1} style={[styles.playerName, { color: colors.foreground }]}>{name}</Text>
      </View>
      <View style={styles.statusButtons}>
        {PRACTICE_ATTENDANCE_OPTIONS.map((option) => {
          const selected = status === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={`${name}: ${option.label}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.id)}
              style={[
                styles.statusButton,
                {
                  backgroundColor: selected ? colors.primary : colors.secondary,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
              testID={`practice-attendance-${option.id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            >
              <Feather
                name={icons[option.id]}
                size={14}
                color={selected ? colors.primaryForeground : colors.mutedForeground}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SkillChip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.skillChip,
        {
          backgroundColor: selected ? colors.primary : colors.secondary,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
      testID={testID}
    >
      <Text style={[styles.skillChipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function PracticeDrillEditor({
  drill,
  index,
  onChange,
  onRemove,
}: {
  drill: PracticeDrill;
  index: number;
  onChange: (next: PracticeDrill) => void;
  onRemove: () => void;
}) {
  const colors = useColors();
  const [category, setCategory] = useState<RatingCategory>('technical');
  const categories = Object.keys(RATING_ATTRIBUTES) as RatingCategory[];
  const toggleSkill = (skillKey: AttributeKey) => {
    const skillKeys = drill.skillKeys.includes(skillKey)
      ? drill.skillKeys.filter((key) => key !== skillKey)
      : [...drill.skillKeys, skillKey];
    onChange({ ...drill, skillKeys });
  };
  return (
    <View style={[styles.drillCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={styles.drillHeader}>
        <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>DRILL {index + 1}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove drill ${index + 1}`}
          onPress={onRemove}
          style={styles.iconAction}
          testID={`practice-drill-remove-${index}`}
        >
          <Feather name="trash-2" size={16} color={colors.destructive} />
        </Pressable>
      </View>
      <TextInput
        value={drill.name}
        onChangeText={(name) => onChange({ ...drill, name })}
        placeholder="Drill name"
        maxLength={100}
        style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
        testID={`practice-drill-name-${index}`}
      />
      <TextInput
        value={drill.notes}
        onChangeText={(notes) => onChange({ ...drill, notes })}
        placeholder="Coaching notes (optional)"
        multiline
        maxLength={1000}
        style={[styles.input, styles.notesInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
        testID={`practice-drill-notes-${index}`}
      />
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>TARGET SKILLS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {categories.map((item) => (
          <SkillChip
            key={item}
            label={CATEGORY_LABELS[item]}
            selected={category === item}
            onPress={() => setCategory(item)}
          />
        ))}
      </ScrollView>
      <View style={styles.skillGrid}>
        {RATING_ATTRIBUTES[category].map((attribute) => (
          <SkillChip
            key={attribute.key}
            label={attribute.label}
            selected={drill.skillKeys.includes(attribute.key)}
            onPress={() => toggleSkill(attribute.key)}
            testID={`practice-drill-skill-${index}-${attribute.key}`}
          />
        ))}
      </View>
      {drill.skillKeys.length ? (
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
          {drill.skillKeys.map(skillLabelForPractice).join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

export function PracticeSessionEditor({
  visible,
  session,
  players,
  dateFormat,
  isNew,
  onCancel,
  onSave,
  onDelete,
}: {
  visible: boolean;
  session: PracticeSession;
  players: Player[];
  dateFormat: 'MDY' | 'DMY';
  isNew: boolean;
  onCancel: () => void;
  onSave: (session: PracticeSession) => void;
  onDelete?: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = isWideWorkspace(width, height);
  const [draft, setDraft] = useState(() => cloneSession(session));
  const [skillCategory, setSkillCategory] = useState<RatingCategory>('physical');
  const [selectedPlayerId, setSelectedPlayerId] = useState(
    () => session.attendance[0]?.playerId ?? players[0]?.id ?? '',
  );
  const [selectedSkillKey, setSelectedSkillKey] = useState<AttributeKey | null>(
    () => session.drills.flatMap((drill) => drill.skillKeys)[0] ?? null,
  );
  const [pendingRating, setPendingRating] = useState<number | null>(null);
  const [pendingNote, setPendingNote] = useState<string | null>(null);
  const allSkills = useMemo(
    () => [...new Set([
      ...draft.drills.flatMap((drill) => drill.skillKeys),
      ...draft.observations.flatMap((observation) =>
        observation.skillKey ? [observation.skillKey] : []),
    ])],
    [draft.drills, draft.observations],
  );
  const selectedPlayer = draft.attendance.find((entry) => entry.playerId === selectedPlayerId)
    ?? players.find((player) => player.id === selectedPlayerId);
  const selectedPlayerName = selectedPlayer
    ? ('playerName' in selectedPlayer
      ? selectedPlayer.playerName
      : selectedPlayer.nickname.trim() || [selectedPlayer.firstName, selectedPlayer.lastName].filter(Boolean).join(' ').trim())
    : '';
  const existingObservation = draft.observations
    .filter((observation) => observation.playerId === selectedPlayerId && observation.skillKey === selectedSkillKey)
    .sort((first, second) => second.recordedAt.localeCompare(first.recordedAt))[0];
  const attendanceCounts = {
    present: draft.attendance.filter((entry) => entry.status === 'present').length,
    absent: draft.attendance.filter((entry) => entry.status === 'absent').length,
    excused: draft.attendance.filter((entry) => entry.status === 'excused').length,
  };

  const setAttendance = (playerId: string, status: PracticeAttendanceStatus) => {
    setDraft((current) => ({
      ...current,
      attendance: current.attendance.map((entry) => entry.playerId === playerId ? { ...entry, status } : entry),
    }));
  };
  const setAllPresent = () => {
    setDraft((current) => ({
      ...current,
      attendance: current.attendance.map((entry) => ({ ...entry, status: 'present' })),
    }));
  };
  const addDrill = () => {
    setDraft((current) => ({
      ...current,
      drills: [...current.drills, {
        id: createPracticeId('drill'),
        name: 'New drill',
        notes: '',
        skillKeys: [],
      }],
    }));
  };
  const updateDrill = (drillId: string, next: PracticeDrill) => {
    setDraft((current) => ({
      ...current,
      drills: current.drills.map((drill) => drill.id === drillId ? next : drill),
      observations: current.observations.map((observation) => observation.drillId === drillId
        && observation.skillKey !== null
        && !next.skillKeys.includes(observation.skillKey)
        ? { ...observation, drillId: null }
        : observation),
    }));
  };
  const removeDrill = (drillId: string) => {
    setDraft((current) => ({
      ...current,
      drills: current.drills.filter((drill) => drill.id !== drillId),
      observations: current.observations.map((observation) => observation.drillId === drillId
        ? { ...observation, drillId: null }
        : observation),
    }));
  };
  const addProgressObservation = () => {
    if (!selectedPlayerId || !selectedSkillKey) return;
    const rating = pendingRating ?? existingObservation?.rating;
    if (rating === null || rating === undefined) return;
    const player = draft.attendance.find((entry) => entry.playerId === selectedPlayerId);
    const rosterPlayer = players.find((entry) => entry.id === selectedPlayerId);
    const playerName = player?.playerName ?? (rosterPlayer
      ? rosterPlayer.nickname.trim() || [rosterPlayer.firstName, rosterPlayer.lastName].filter(Boolean).join(' ').trim()
      : 'Former player');
    const drill = draft.drills.find((item) => item.skillKeys.includes(selectedSkillKey));
    const now = new Date().toISOString();
    const observation = {
      id: existingObservation?.id ?? createPracticeId('progress'),
      playerId: selectedPlayerId,
      playerName,
      skillKey: selectedSkillKey,
      rating,
      notes: pendingNote ?? existingObservation?.notes ?? '',
      drillId: drill?.id ?? null,
      recordedAt: now,
      ...(existingObservation?.ratingSuggestionAppliedAt
        ? { ratingSuggestionAppliedAt: existingObservation.ratingSuggestionAppliedAt }
        : {}),
    };
    setDraft((current) => ({
      ...current,
      observations: existingObservation
        ? current.observations.map((entry) => entry.id === existingObservation.id ? observation : entry)
        : [...current.observations, observation],
    }));
    setPendingRating(null);
    setPendingNote(null);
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
              maxWidth: isWide ? 1050 : 560,
              maxHeight: Math.max(360, height - insets.top - insets.bottom - 24),
            },
          ]}
          testID="practice-editor"
        >
          <View style={[styles.dialogHeader, { borderBottomColor: colors.border }]}>
            <View style={styles.dialogTitleCopy}>
              <Text style={[styles.kicker, { color: colors.primary }]}>PRACTICE</Text>
              <Text style={[styles.dialogTitle, { color: colors.foreground }]}>{isNew ? 'Add practice' : 'Edit practice'}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close practice editor"
              onPress={onCancel}
              style={styles.closeButton}
              testID="practice-editor-close"
            >
              <Feather name="x" size={21} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat
            style={styles.editorScroll}
            contentContainerStyle={styles.editorContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            <View style={[styles.editorColumns, isWide && styles.editorColumnsWide]} testID="practice-editor-columns">
              <View style={[styles.editorColumn, isWide && styles.editorColumnWide]} testID="practice-editor-session-column">
                <SectionCard title="Session">
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>DATE</Text>
                    <View style={styles.dateButtonRow}>
                      <DateTimePickerButton
                        value={isPracticeDateValue(draft.date) ? new Date(`${draft.date}T12:00:00`) : new Date()}
                        mode="date"
                        label="Choose practice date"
                        onSelect={(date) => setDraft((current) => ({
                          ...current,
                          date: localPracticeDate(date),
                        }))}
                        testID="practice-date-picker"
                      />
                      <Text style={[styles.dateDisplay, { color: colors.foreground }]}>
                        {formatIsoDate(draft.date, dateFormat)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>TIME · OPTIONAL</Text>
                    <View style={styles.timeRow}>
                      {draft.time ? (
                        <>
                          <DateTimePickerButton
                            value={new Date(`2000-01-01T${draft.time}:00`)}
                            mode="time"
                            label="Choose practice start time"
                            onSelect={(date) => setDraft((current) => ({
                              ...current,
                              time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
                            }))}
                            displayValue={formatPracticeTime(draft.time)}
                            testID="practice-time-picker"
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Remove practice time"
                            onPress={() => setDraft((current) => ({ ...current, time: null }))}
                            style={styles.removeTimeButton}
                            testID="practice-time-clear"
                          >
                            <Feather name="x" size={16} color={colors.mutedForeground} />
                          </Pressable>
                        </>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setDraft((current) => ({ ...current, time: '17:00' }))}
                          style={[styles.addTimeButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                          testID="practice-time-add"
                        >
                          <Feather name="clock" size={15} color={colors.primary} />
                          <Text style={[styles.markAllText, { color: colors.foreground }]}>Add start time</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>SESSION NAME</Text>
                    <TextInput
                      value={draft.title}
                      onChangeText={(title) => setDraft((current) => ({ ...current, title }))}
                      placeholder="Optional, e.g. Passing & movement"
                      maxLength={100}
                      style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                      testID="practice-title"
                    />
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>SESSION NOTES</Text>
                    <TextInput
                      value={draft.notes}
                      onChangeText={(notes) => setDraft((current) => ({ ...current, notes }))}
                      placeholder="Optional notes"
                      multiline
                      maxLength={2000}
                      style={[styles.input, styles.notesInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                      testID="practice-notes"
                    />
                  </View>
                </SectionCard>

                <SectionCard
                  title="Attendance"
                  trailing={
                    <Text style={[styles.countSummary, { color: colors.mutedForeground }]}>
                      {attendanceCounts.present} present · {attendanceCounts.absent} absent
                    </Text>
                  }
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={setAllPresent}
                    style={[styles.markAllButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                    testID="practice-mark-all-present"
                  >
                    <Feather name="check-circle" size={15} color={colors.primary} />
                    <Text style={[styles.markAllText, { color: colors.foreground }]}>Mark all present</Text>
                  </Pressable>
                  {draft.attendance.length ? (
                    <View>
                      {draft.attendance.map((entry) => (
                        <AttendanceRow
                          key={entry.playerId}
                          name={entry.playerName}
                          jerseyNumber={entry.jerseyNumber}
                          status={entry.status}
                          onChange={(status) => setAttendance(entry.playerId, status)}
                        />
                      ))}
                    </View>
                  ) : (
                    <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                      This team has no players yet. Attendance can be added after the roster is set up.
                    </Text>
                  )}
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    Tap a player’s status to mark them present, absent, or excused.
                  </Text>
                </SectionCard>
              </View>

              <View style={[styles.editorColumn, isWide && styles.editorColumnWide]} testID="practice-editor-activity-column">
                <SectionCard
                  title="Drills and skills"
                  trailing={
                    <Text style={[styles.optionalLabel, { color: colors.mutedForeground }]}>OPTIONAL</Text>
                  }
                >
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    Leave this section empty for attendance-only tracking.
                  </Text>
                  {draft.drills.map((drill, index) => (
                    <PracticeDrillEditor
                      key={drill.id}
                      drill={drill}
                      index={index}
                      onChange={(next) => updateDrill(drill.id, next)}
                      onRemove={() => removeDrill(drill.id)}
                    />
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    onPress={addDrill}
                    style={[styles.secondaryAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                    testID="practice-add-drill"
                  >
                    <Feather name="plus" size={16} color={colors.primary} />
                    <Text style={[styles.actionText, { color: colors.foreground }]}>Add drill</Text>
                  </Pressable>
                </SectionCard>

                <SectionCard title="Skill progress and notes">
                  {allSkills.length ? (
                    <>
                      <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                        Record a private 1–5 coaching check. Trends may suggest a Player Rating update; nothing changes until a coach approves it.
                      </Text>
                      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PLAYER</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {draft.attendance.map((entry) => (
                          <SkillChip
                            key={entry.playerId}
                            label={entry.playerName}
                            selected={selectedPlayerId === entry.playerId}
                            testID={`practice-progress-player-${entry.playerId}`}
                            onPress={() => {
                              setSelectedPlayerId(entry.playerId);
                              setPendingRating(null);
                              setPendingNote(null);
                            }}
                          />
                        ))}
                      </ScrollView>
                      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>TARGET SKILL</Text>
                      <View style={styles.skillGrid}>
                        {allSkills.map((skillKey) => (
                          <SkillChip
                            key={skillKey}
                            label={skillLabelForPractice(skillKey)}
                            selected={selectedSkillKey === skillKey}
                            testID={`practice-progress-skill-${skillKey}`}
                            onPress={() => {
                              setSelectedSkillKey(skillKey);
                              setPendingRating(null);
                              setPendingNote(null);
                            }}
                          />
                        ))}
                      </View>
                      {selectedSkillKey && selectedPlayerName ? (
                        <>
                          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                            {skillLabelForPractice(selectedSkillKey).toUpperCase()} · 1–5
                          </Text>
                          <View style={styles.ratingRow}>
                            {PRACTICE_SKILL_RATINGS.map((option) => {
                              const currentRating = pendingRating ?? existingObservation?.rating ?? null;
                              const selected = currentRating === option.value;
                              return (
                                <Pressable
                                  key={option.value}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${option.value}, ${option.label}`}
                                  accessibilityState={{ selected }}
                                  onPress={() => setPendingRating(option.value)}
                                  style={[
                                    styles.ratingChoice,
                                    {
                                      backgroundColor: selected ? colors.primary : colors.secondary,
                                      borderColor: selected ? colors.primary : colors.border,
                                    },
                                  ]}
                                  testID={`practice-progress-rating-${option.value}`}
                                >
                                  <Text style={[styles.ratingValue, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                                    {option.value}
                                  </Text>
                                  <Text style={[styles.ratingLabel, { color: selected ? colors.primaryForeground : colors.mutedForeground }]}>
                                    {option.label}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                          <TextInput
                            value={pendingNote ?? existingObservation?.notes ?? ''}
                            onChangeText={setPendingNote}
                            placeholder="Optional coaching observation"
                            maxLength={1000}
                            multiline
                            style={[styles.input, styles.notesInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                            testID="practice-progress-note"
                          />
                          {!pendingRating && existingObservation?.rating == null ? (
                            <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                              Choose a 1–5 rating before saving this progress check.
                            </Text>
                          ) : null}
                          <Pressable
                            accessibilityRole="button"
                            onPress={addProgressObservation}
                            disabled={pendingRating === null && existingObservation?.rating == null}
                            style={[
                              styles.secondaryAction,
                              {
                                backgroundColor: colors.secondary,
                                borderColor: colors.border,
                                opacity: pendingRating === null && existingObservation?.rating == null ? 0.55 : 1,
                              },
                            ]}
                            testID="practice-add-progress"
                          >
                            <Feather name={existingObservation ? 'refresh-cw' : 'plus'} size={15} color={colors.primary} />
                            <Text style={[styles.actionText, { color: colors.foreground }]}>
                              {existingObservation ? 'Update progress check' : `Record for ${selectedPlayerName}`}
                            </Text>
                          </Pressable>
                        </>
                      ) : null}
                      {draft.observations.length ? (
                        <View style={styles.observationsList}>
                          {draft.observations.map((observation) => (
                            <View key={observation.id} style={[styles.observationRow, { borderTopColor: colors.border }]}>
                              <View style={styles.flex}>
                                <Text style={[styles.observationTitle, { color: colors.foreground }]}>
                                  {observation.playerName} · {observation.skillKey
                                    ? skillLabelForPractice(observation.skillKey)
                                    : 'Practice note'}
                                </Text>
                                {observation.notes ? (
                                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{observation.notes}</Text>
                                ) : null}
                                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                                  Logged {formatRecordedTime(observation.recordedAt)}
                                </Text>
                              </View>
                              <Text style={[styles.observationRating, { color: colors.primary }]}>{observation.rating ?? '—'}</Text>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${observation.playerName} progress check`}
                                onPress={() => setDraft((current) => ({
                                  ...current,
                                  observations: current.observations.filter((entry) => entry.id !== observation.id),
                                }))}
                                style={styles.iconAction}
                                testID={`practice-progress-remove-${observation.id}`}
                              >
                                <Feather name="x" size={16} color={colors.mutedForeground} />
                              </Pressable>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </>
                  ) : (
                    <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                      Add target skills to a drill before recording player progress.
                    </Text>
                  )}
                </SectionCard>
              </View>
            </View>
          </KeyboardAwareScrollViewCompat>
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            {onDelete ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete practice"
                onPress={onDelete}
                style={[styles.deleteButton, { backgroundColor: colors.secondary }]}
                testID="practice-delete"
              >
                <Feather name="trash-2" size={16} color={colors.destructive} />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={[styles.footerButton, styles.cancelButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-cancel"
            >
              <Feather name="x" size={17} color={colors.foreground} />
              <Text style={[styles.actionText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onSave(draft)}
              style={[styles.footerButton, styles.saveButton, { backgroundColor: colors.primary }]}
              testID="practice-save"
            >
              <Feather name="check" size={17} color={colors.primaryForeground} />
              <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Save practice</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function isPracticeDateValue(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T12:00:00`).getTime());
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  dialog: { width: '100%', flexShrink: 1, borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  dialogHeader: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1 },
  dialogTitleCopy: { flex: 1, gap: 1 },
  kicker: { fontSize: TEXT_SIZE.caption, lineHeight: 14, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: 1.2 },
  dialogTitle: { fontSize: TEXT_SIZE.section, lineHeight: 23, fontWeight: TEXT_WEIGHT.heavy },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  editorScroll: { flexShrink: 1 },
  editorContent: { padding: 12, gap: 12 },
  editorColumns: { gap: 12 },
  editorColumnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  editorColumn: { gap: 12 },
  editorColumnWide: { flex: 1, minWidth: 0 },
  sectionCard: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  sectionHeader: { minHeight: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  countSummary: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  optionalLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.6 },
  fieldGroup: { gap: 5 },
  dateButtonRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 },
  timeRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 7 },
  removeTimeButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  addTimeButton: { minHeight: 38, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  dateDisplay: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  fieldLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9, fontSize: TEXT_SIZE.body },
  notesInput: { minHeight: 62, textAlignVertical: 'top' },
  helperText: { fontSize: TEXT_SIZE.small, lineHeight: 17 },
  markAllButton: { minHeight: 37, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, borderWidth: 1, borderRadius: 10 },
  markAllText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  attendanceRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  playerCopy: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  jersey: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  playerName: { flexShrink: 1, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  statusButtons: { flexDirection: 'row', gap: 5 },
  statusButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 9 },
  chipRow: { flexDirection: 'row', gap: 6, paddingVertical: 1 },
  skillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillChip: { minHeight: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  skillChipText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  drillCard: { padding: 10, borderWidth: 1, borderRadius: 12, gap: 8 },
  drillHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconAction: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  secondaryAction: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11 },
  actionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  ratingRow: { flexDirection: 'row', gap: 5 },
  ratingChoice: { flex: 1, minWidth: 0, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 2, paddingVertical: 5 },
  ratingValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  ratingLabel: { fontSize: 9, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  observationsList: { gap: 4 },
  observationRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  observationTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  observationRating: { minWidth: 22, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy, textAlign: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, padding: 12 },
  deleteButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  footerButton: { minHeight: 44, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderRadius: 11, paddingHorizontal: 10 },
  cancelButton: { borderColor: 'transparent' },
  saveButton: { borderColor: 'transparent' },
});
