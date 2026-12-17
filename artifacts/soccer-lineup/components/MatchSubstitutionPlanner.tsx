import { useEffect, useMemo, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import {
  getMatchElapsedSeconds,
  isMatchInProgress,
  type GameDayMatch,
  type MatchStarter,
  type PlannedMatchLineupEditBatch,
  type PlannedMatchSubstitution,
} from '@/data/gameday';
import type { Player } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { useMatchNow } from '@/hooks/useMatchNow';
import { InsetDivider } from '@/components/InsetDivider';

type Props = {
  match: GameDayMatch;
  showMinutePlanning: boolean;
  landscape?: boolean;
  players: Player[];
  startingLineup: MatchStarter[];
  onField: MatchStarter[];
  onOpenQueue: () => void;
  onAdd: (playerOffId: string, playerOnId: string, minute: number) => string | null;
  onRemove: (planId: string) => void;
  onApply: (planId: string) => string | null;
  onRemoveEditBatch: (batchId: string, editId: string) => void;
  onApplyEditBatch: (batchId: string, editId: string) => string | null;
};

function playerLabel(player: Player) {
  return player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player';
}

export function MatchSubstitutionPlanner({
  match,
  showMinutePlanning,
  landscape = false,
  players,
  startingLineup,
  onField,
  onOpenQueue,
  onAdd,
  onRemove,
  onApply,
  onRemoveEditBatch,
  onApplyEditBatch,
}: Props) {
  const colors = useColors();
  const matchNow = useMatchNow(match, 'minute');
  const seconds = getMatchElapsedSeconds(match, matchNow);
  const [expanded, setExpanded] = useState(false);
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const [openPicker, setOpenPicker] = useState<'off' | 'on' | null>(null);
  const [playerOffId, setPlayerOffId] = useState('');
  const [playerOnId, setPlayerOnId] = useState('');
  const [minuteDraft, setMinuteDraft] = useState(String(Math.max(1, Math.floor(seconds / 60) + 5)));
  const [issue, setIssue] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const inProgress = isMatchInProgress(match.status);
  const absentIds = useMemo(() => new Set(match.absentPlayerIds), [match.absentPlayerIds]);
  const field = inProgress ? onField : startingLineup;
  const fieldIds = useMemo(() => new Set(field.map((entry) => entry.playerId)), [field]);
  const playerById = useMemo(() => new Map(players.map((player) => [player.id, player])), [players]);
  const outgoingPlayers = useMemo(
    () => field.map((entry) => playerById.get(entry.playerId))
      .filter((player): player is Player => !!player && !absentIds.has(player.id)),
    [absentIds, field, playerById],
  );
  const incomingPlayers = useMemo(
    () => players.filter((player) => !fieldIds.has(player.id) && !absentIds.has(player.id)),
    [absentIds, fieldIds, players],
  );
  const selectedOff = playerById.get(playerOffId);
  const selectedOn = playerById.get(playerOnId);
  const plans = match.substitutionPlans ?? [];
  const editBatches = match.lineupEditPlans ?? [];
  const orderedPlans = useMemo(
    () => [...plans].sort((a, b) => (a.minute ?? -1) - (b.minute ?? -1)),
    [plans],
  );
  const orderedEditBatches = useMemo(() => [...editBatches], [editBatches]);
  const pendingCount = plans.filter((plan) => !plan.appliedAt).length +
    editBatches.reduce((count, batch) =>
      count + batch.edits.filter((edit) => !edit.appliedAt && !batch.appliedAt).length, 0);
  const previousPendingCount = useRef(pendingCount);
  useEffect(() => {
    if (pendingCount > previousPendingCount.current) setExpanded(true);
    previousPendingCount.current = pendingCount;
  }, [pendingCount]);
  const sectionPalette = submenuTogglePalette(colors, expanded);
  const directQuickSubPalette = submenuTogglePalette(colors, false);
  const schedulePalette = submenuTogglePalette(colors, scheduleExpanded);

  const addPlan = () => {
    const minute = Number.parseInt(minuteDraft, 10);
    const error = onAdd(playerOffId, playerOnId, minute);
    if (error) {
      setIssue(error);
      setNotice(null);
      return;
    }
    setIssue(null);
    setNotice(`Substitution planned for minute ${minute}.`);
    setPlayerOffId('');
    setPlayerOnId('');
    setMinuteDraft(String(Math.max(1, Math.floor(seconds / 60) + 5)));
    setOpenPicker(null);
  };

  const renderQueuedItems = (pendingOnly = false) => {
    const visibleEditItems = orderedEditBatches.flatMap((batch) =>
      batch.edits
        .filter((edit) => !pendingOnly || (!edit.appliedAt && !batch.appliedAt))
        .map((edit) => ({ batch, edit })));
    const visiblePlans = pendingOnly
      ? orderedPlans.filter((plan) => !plan.appliedAt)
      : orderedPlans;

    return (
      <>
        {visibleEditItems.length ? (
          <View style={[styles.queuedChanges, landscape ? styles.queuedChangesLandscape : null]}>
            {visibleEditItems.map(({ batch, edit }: {
              batch: PlannedMatchLineupEditBatch;
              edit: PlannedMatchLineupEditBatch['edits'][number];
            }, index) => {
              const pending = !batch.appliedAt && !edit.appliedAt;
              const editLabel = edit.kind === 'substitution'
                ? `${edit.playerOffName} off · ${edit.playerOnName} on`
                : `${edit.playerAName} ↔ ${edit.playerBName}`;
              const editType = edit.kind === 'substitution' ? 'Substitution' : 'Position swap';
              const editId = edit.id ?? `${batch.id}_edit_${index + 1}`;
              return (
                <View
                  key={editId}
                  testID={`gameday-lineup-edit-${editId}`}
                  style={[
                    styles.planRow,
                    landscape ? styles.planRowLandscape : null,
                    { borderColor: colors.border },
                  ]}
                >
                  <View style={styles.planCopy}>
                    <Text style={[styles.planTitle, { color: colors.foreground }]}>
                      {editLabel}
                    </Text>
                    <Text style={[styles.helper, { color: pending ? colors.mutedForeground : colors.primary }]}>
                      {editType} · {pending ? 'Awaiting approval' : 'Applied'}
                    </Text>
                  </View>
                  {pending && inProgress ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Approve and apply ${editLabel}`}
                      testID={`gameday-lineup-edit-apply-${editId}`}
                      onPress={() => {
                        const error = onApplyEditBatch(batch.id, editId);
                        setIssue(error);
                        setNotice(error ? null : 'Change applied.');
                      }}
                      style={[styles.iconAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                    >
                      <Feather name="check" size={17} color={colors.primary} />
                    </Pressable>
                  ) : null}
                  {pending ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Decline ${editLabel}`}
                      testID={`gameday-lineup-edit-remove-${editId}`}
                      onPress={() => onRemoveEditBatch(batch.id, editId)}
                      style={[styles.iconAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                    >
                      <Feather name="x" size={16} color={colors.destructive} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {visiblePlans.length ? (
        <View style={[styles.queuedChanges, landscape ? styles.queuedChangesLandscape : null]}>
        {visiblePlans.map((plan: PlannedMatchSubstitution) => {
          const due = inProgress && (plan.minute === null || seconds >= plan.minute * 60);
          const status = plan.appliedAt ? 'Applied' : plan.minute === null ? 'Pending' : due ? 'Ready' : 'Planned';
          return (
            <View
              key={plan.id}
              testID={`gameday-plan-sub-row-${plan.id}`}
              style={[
                styles.planRow,
                landscape ? styles.planRowLandscape : null,
                { borderColor: colors.border },
              ]}
            >
              <View style={styles.planCopy}>
                <Text style={[styles.planTitle, { color: colors.foreground }]}>
                  {plan.playerOffName} → {plan.playerOnName}
                </Text>
                <Text style={[styles.helper, { color: due && !plan.appliedAt ? colors.primary : colors.mutedForeground }]}>
                  {status}{plan.minute === null ? '' : ` · ${plan.minute}′`}
                </Text>
              </View>
              {due && !plan.appliedAt && inProgress ? (
                <Pressable
                  accessibilityRole="button"
                  testID={`gameday-plan-sub-apply-${plan.id}`}
                  onPress={() => {
                    const error = onApply(plan.id);
                    setIssue(error);
                    setNotice(error ? null : 'Sub applied.');
                  }}
                  style={[styles.smallAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                >
                  <Text style={[styles.smallActionText, { color: colors.foreground }]}>Apply</Text>
                </Pressable>
              ) : null}
              {!plan.appliedAt ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={plan.minute === null
                    ? 'Remove substitution waiting for referee'
                    : `Remove planned substitution for minute ${plan.minute}`}
                  testID={`gameday-plan-sub-remove-${plan.id}`}
                  onPress={() => onRemove(plan.id)}
                  style={[styles.removeButton, { borderColor: colors.border }]}
                >
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
        </View>
        ) : null}
      </>
    );
  };

  const renderQuickSubButton = (direct = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Quick substitution"
      onPress={onOpenQueue}
      style={[
        direct ? styles.sectionToggle : styles.quickSubButton,
        {
          backgroundColor: direct ? directQuickSubPalette.backgroundColor : colors.secondary,
          borderColor: direct ? directQuickSubPalette.borderColor : colors.border,
        },
      ]}
      testID="gameday-plan-sub-quick"
    >
      <Feather name="repeat" size={15} color={direct ? directQuickSubPalette.iconColor : colors.foreground} />
      <Text style={[styles.sectionToggleText, { color: direct ? directQuickSubPalette.textColor : colors.foreground }]}>Quick Sub</Text>
      {direct && pendingCount > 0 ? (
        <View style={[styles.pendingBadge, styles.directPendingBadge, { backgroundColor: colors.primary }]}>
          <Text style={[styles.pendingBadgeText, { color: colors.primaryForeground }]}>{pendingCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );

  const renderPlayerOptions = (mode: 'off' | 'on') => {
    const options = mode === 'off' ? outgoingPlayers : incomingPlayers;
    const selectedId = mode === 'off' ? playerOffId : playerOnId;
    const setSelectedId = mode === 'off' ? setPlayerOffId : setPlayerOnId;
    return (
      <View style={styles.optionGrid}>
        {options.map((player) => {
          const selected = selectedId === player.id;
          const palette = submenuChoicePalette(colors, selected);
          return (
            <Pressable
              key={player.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${mode === 'off' ? 'Player leaving' : 'Player entering'}: ${playerLabel(player)}`}
              testID={`gameday-plan-sub-${mode}-player-${player.id}`}
              onPress={() => {
                setSelectedId(player.id);
                setOpenPicker(null);
                setIssue(null);
              }}
              style={[
                styles.choice,
                {
                  backgroundColor: palette.backgroundColor,
                  borderColor: palette.borderColor,
                },
              ]}
            >
              <Text style={[styles.choiceText, { color: palette.textColor }]}>{playerLabel(player)}</Text>
            </Pressable>
          );
        })}
        {!options.length ? (
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            {mode === 'off' ? 'Choose a lineup first.' : 'No bench players.'}
          </Text>
        ) : null}
      </View>
    );
  };

  const renderPlayerPicker = (mode: 'off' | 'on') => {
    const selected = mode === 'off' ? selectedOff : selectedOn;
    const title = mode === 'off' ? 'Off' : 'On';
    const isOpen = openPicker === mode;
    const palette = submenuTogglePalette(colors, isOpen);
    return (
      <View style={styles.pickerSection}>
        <Text style={[styles.pickerLabel, { color: colors.mutedForeground }]}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          testID={`gameday-plan-sub-${mode}-picker`}
          onPress={() => setOpenPicker(isOpen ? null : mode)}
          style={[
            styles.pickerButton,
          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
          ]}
        >
          <Text numberOfLines={1} style={[styles.pickerText, { color: palette.textColor }]}>
            {selected ? playerLabel(selected) : 'Select player'}
          </Text>
          <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} />
        </Pressable>
        {isOpen ? renderPlayerOptions(mode) : null}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {showMinutePlanning ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pendingCount ? `Subs, ${pendingCount} pending changes` : 'Subs'}
          accessibilityState={{ expanded }}
          testID="gameday-plan-sub-toggle"
          onPress={() => {
            setExpanded((current) => !current);
            setIssue(null);
            setNotice(null);
          }}
          style={[
            styles.sectionToggle,
            { backgroundColor: sectionPalette.backgroundColor, borderColor: sectionPalette.borderColor },
          ]}
        >
          <Feather name="repeat" size={15} color={sectionPalette.iconColor} />
          <Text style={[styles.sectionToggleText, { color: sectionPalette.textColor }]}>Subs</Text>
          {pendingCount > 0 ? (
            <View style={[styles.pendingBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.pendingBadgeText, { color: colors.primaryForeground }]}>{pendingCount}</Text>
            </View>
          ) : null}
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={sectionPalette.chevronColor} />
        </Pressable>
      ) : (
        renderQuickSubButton(true)
      )}

      {!showMinutePlanning && pendingCount > 0 ? (
        <View
          style={[styles.pendingQueuePanel, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="gameday-plan-sub-pending"
        >
          <Text style={[styles.pendingQueueTitle, { color: colors.foreground }]}>
            Pending changes · {pendingCount}
          </Text>
          {renderQueuedItems(true)}
        </View>
      ) : null}

      {showMinutePlanning && expanded ? (
        <View
          style={[styles.expandedContent, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="gameday-plan-sub-panel"
        >
      {inProgress ? (
        renderQuickSubButton()
      ) : null}
      {orderedPlans.length || orderedEditBatches.length ? renderQueuedItems() : null}
      {expanded && !orderedPlans.length && !orderedEditBatches.length ? (
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>No pending changes.</Text>
      ) : null}

      {expanded && showMinutePlanning && match.status !== 'ended' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: scheduleExpanded }}
          testID="gameday-plan-sub-schedule-toggle"
          onPress={() => setScheduleExpanded((current) => !current)}
          style={[styles.scheduleToggle, {
            backgroundColor: schedulePalette.backgroundColor,
            borderColor: schedulePalette.borderColor,
          }]}
        >
          <Feather name="clock" size={15} color={schedulePalette.iconColor} />
          <Text style={[styles.scheduleToggleText, { color: schedulePalette.textColor }]}>Plan by minute</Text>
          <Feather name={scheduleExpanded ? 'chevron-up' : 'chevron-down'} size={15} color={schedulePalette.chevronColor} />
        </Pressable>
      ) : null}

      {expanded && showMinutePlanning && scheduleExpanded && match.status !== 'ended' ? (
        <>
        <InsetDivider testID="gameday-plan-sub-form-divider" />
        <View style={styles.form}>
          {!field.length ? (
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>
              Choose a lineup first.
            </Text>
          ) : (
            <>
              <View style={styles.playerRow}>
                {renderPlayerPicker('off')}
                {renderPlayerPicker('on')}
              </View>
              <View style={styles.minuteRow}>
                <View style={styles.minuteCopy}>
                  <Text style={[styles.pickerLabel, { color: colors.foreground }]}>Minute</Text>
                </View>
                <View style={[styles.minuteInputWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <TextInput
                    accessibilityLabel="Planned substitution minute"
                    testID="gameday-plan-sub-minute"
                    keyboardType="number-pad"
                    value={minuteDraft}
                    onChangeText={(value) => {
                      setMinuteDraft(value.replace(/\D/g, '').slice(0, 3));
                      setIssue(null);
                    }}
                    maxLength={3}
                    style={[styles.minuteInput, { color: colors.foreground }]}
                  />
                  <Text style={[styles.minuteUnit, { color: colors.mutedForeground }]}>min</Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                testID="gameday-plan-sub-save"
                disabled={!playerOffId || !playerOnId || !minuteDraft}
                onPress={addPlan}
                style={[
                  styles.saveButton,
                  {
                    backgroundColor: playerOffId && playerOnId && minuteDraft ? colors.primary : colors.secondary,
                    borderColor: colors.border,
                    opacity: playerOffId && playerOnId && minuteDraft ? 1 : 0.6,
                  },
                ]}
              >
                <Feather name="clock" size={16} color={playerOffId && playerOnId && minuteDraft ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={[
                  styles.saveButtonText,
                  { color: playerOffId && playerOnId && minuteDraft ? colors.primaryForeground : colors.mutedForeground },
                ]}>
                  Add to Queue
                </Text>
              </Pressable>
            </>
          )}
        </View>
        </>
      ) : null}

      {issue ? <Text accessibilityRole="alert" style={[styles.message, { color: colors.destructive }]}>{issue}</Text> : null}
      {notice ? <Text style={[styles.message, { color: colors.primary }]}>{notice}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = {
  container: { width: '100%' as const, gap: 8 },
  quickSubButton: { alignSelf: 'stretch' as const, minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6 },
  directPendingBadge: { position: 'absolute' as const, right: 10, top: 9 },
  sectionToggle: { alignSelf: 'stretch' as const, minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6 },
  sectionToggleText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' as const },
  pendingBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center' as const, justifyContent: 'center' as const },
  pendingBadgeText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' as const },
  expandedContent: { borderWidth: 1, borderTopWidth: 0, borderRadius: 14, padding: 12, gap: 10 },
  pendingQueuePanel: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 6 },
  pendingQueueTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  queuedChanges: { gap: 5, paddingTop: 2 },
  queuedChangesLandscape: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  helper: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  scheduleToggle: { minHeight: 38, paddingHorizontal: 10, borderWidth: 1, borderRadius: 10, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 7 },
  scheduleToggleText: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  planRow: { borderTopWidth: 1, paddingTop: 9, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  // Keep the minimum small enough for two rows to share one line on a phone in
  // landscape, where the center column is about 460 points wide.
  planRowLandscape: { width: '48%' as const, minWidth: 220, flexGrow: 1 },
  planCopy: { flex: 1, gap: 2 },
  planTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  iconAction: { width: 36, height: 36, borderWidth: 1, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const },
  smallAction: { minHeight: 34, minWidth: 54, paddingHorizontal: 10, borderWidth: 1, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const },
  smallActionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  removeButton: { width: 34, height: 34, borderWidth: 1, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const },
  form: { paddingTop: 2, gap: 10 },
  playerRow: { flexDirection: 'row' as const, gap: 8 },
  pickerSection: { flex: 1, gap: 4 },
  pickerLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  pickerButton: { minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 6 },
  pickerText: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.medium },
  optionGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 6, paddingTop: 2 },
  choice: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' as const, justifyContent: 'center' as const },
  choiceText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.medium },
  minuteRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 12 },
  minuteCopy: { flex: 1, gap: 2 },
  minuteInputWrap: { minWidth: 78, height: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 4 },
  minuteInput: { minWidth: 30, padding: 0, textAlign: 'center' as const, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  minuteUnit: { fontSize: TEXT_SIZE.small },
  saveButton: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8 },
  saveButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  message: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
};
