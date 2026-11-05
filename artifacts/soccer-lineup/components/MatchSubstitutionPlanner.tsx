import { useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { TextInput, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import {
  isMatchInProgress,
  type GameDayMatch,
  type MatchStarter,
  type PlannedMatchLineupEditBatch,
  type PlannedMatchSubstitution,
} from '@/data/gameday';
import type { Player } from '@/data/squad';
import { useColors } from '@/hooks/useColors';

type Props = {
  match: GameDayMatch;
  players: Player[];
  seconds: number;
  startingLineup: MatchStarter[];
  onField: MatchStarter[];
  onOpenQueue: () => void;
  onAdd: (playerOffId: string, playerOnId: string, minute: number) => string | null;
  onRemove: (planId: string) => void;
  onApply: (planId: string) => string | null;
  onRemoveEditBatch: (batchId: string) => void;
  onApplyEditBatch: (batchId: string) => string | null;
};

function playerLabel(player: Player) {
  return player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player';
}

export function MatchSubstitutionPlanner({
  match,
  players,
  seconds,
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
    editBatches.filter((batch) => !batch.appliedAt).length;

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
            {mode === 'off' ? 'Choose the starting lineup first.' : 'No bench players are available.'}
          </Text>
        ) : null}
      </View>
    );
  };

  const renderPlayerPicker = (mode: 'off' | 'on') => {
    const selected = mode === 'off' ? selectedOff : selectedOn;
    const title = mode === 'off' ? 'Player Off' : 'Player On';
    const isOpen = openPicker === mode;
    const palette = submenuChoicePalette(colors, isOpen);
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
            {selected ? playerLabel(selected) : `Choose ${mode === 'off' ? 'player off' : 'player on'}`}
          </Text>
          <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={palette.textColor} />
        </Pressable>
        {isOpen ? renderPlayerOptions(mode) : null}
      </View>
    );
  };

  return (
    <View style={expanded
      ? [styles.card, { backgroundColor: colors.card, borderColor: colors.border }]
      : styles.collapsedContainer}>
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
          expanded ? styles.headingToggle : styles.collapsedToggle,
          { backgroundColor: colors.secondary, borderColor: colors.border },
        ]}
      >
        <Feather name="repeat" size={15} color={colors.primary} />
        {expanded ? (
          <View style={styles.headingCopy}>
            <Text style={[styles.heading, { color: colors.foreground }]}>{titleCaseHeader('Subs')}</Text>
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>
              {pendingCount ? `${pendingCount} pending` : 'Queue or schedule changes'}
            </Text>
          </View>
        ) : (
          <Text style={[styles.collapsedToggleText, { color: colors.foreground }]}>Subs</Text>
        )}
        {!expanded && pendingCount > 0 ? (
          <View style={[styles.pendingBadge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.pendingBadgeText, { color: colors.primaryForeground }]}>{pendingCount}</Text>
          </View>
        ) : null}
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
      </Pressable>

      {expanded && inProgress && match.status !== 'ended' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Queue substitutions or position swaps"
          testID="gameday-plan-sub-queue"
          onPress={onOpenQueue}
          style={[styles.queueButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
        >
          <Feather name="repeat" size={15} color={colors.primaryForeground} />
          <Text style={[styles.queueButtonText, { color: colors.primaryForeground }]}>Queue sub or position swap</Text>
        </Pressable>
      ) : null}

      {expanded && editBatches.length ? (
        <View style={styles.queuedChanges}>
          <Text style={[styles.queuedHeading, { color: colors.mutedForeground }]}>Queued changes</Text>
          {orderedEditBatches.map((batch: PlannedMatchLineupEditBatch) => {
            const pending = !batch.appliedAt;
            const summary = batch.edits.map((edit) => edit.kind === 'substitution'
              ? `${edit.playerOffName} → ${edit.playerOnName}`
              : `${edit.playerAName} ↔ ${edit.playerBName}`).join(' · ');
            return (
              <View
                key={batch.id}
                testID={`gameday-lineup-edit-batch-${batch.id}`}
                style={[styles.planRow, { borderColor: colors.border }]}
              >
                <View style={styles.planCopy}>
                  <Text style={[styles.planTitle, { color: colors.foreground }]}>
                    {batch.edits.length} change{batch.edits.length === 1 ? '' : 's'} · {batch.appliedAt ? 'Applied' : 'Waiting for referee'}
                  </Text>
                  <Text style={[styles.helper, { color: colors.mutedForeground }]}>{summary}</Text>
                </View>
                {pending && inProgress ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Approve and apply queued lineup changes"
                    testID={`gameday-lineup-edit-batch-apply-${batch.id}`}
                    onPress={() => {
                      const error = onApplyEditBatch(batch.id);
                      setIssue(error);
                      setNotice(error ? null : 'Queued substitutions and position swaps approved and applied together.');
                    }}
                    style={[styles.smallAction, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  >
                    <Text style={[styles.smallActionText, { color: colors.primaryForeground }]}>Approve</Text>
                  </Pressable>
                ) : null}
                {pending ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove queued lineup changes"
                    testID={`gameday-lineup-edit-batch-remove-${batch.id}`}
                    onPress={() => onRemoveEditBatch(batch.id)}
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

      {expanded ? orderedPlans.map((plan: PlannedMatchSubstitution) => {
        const due = inProgress && (plan.minute === null || seconds >= plan.minute * 60);
        const status = plan.appliedAt ? 'Applied' : plan.minute === null ? 'Waiting for referee' : due ? 'Due now' : 'Upcoming';
        return (
          <View
            key={plan.id}
            testID={`gameday-plan-sub-row-${plan.id}`}
            style={[styles.planRow, { borderColor: colors.border }]}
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
                  setNotice(error ? null : 'Substitution applied to the match.');
                }}
                style={[styles.smallAction, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              >
                <Text style={[styles.smallActionText, { color: colors.primaryForeground }]}>Apply</Text>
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
      }) : null}
      {expanded && !orderedPlans.length && !orderedEditBatches.length ? (
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>
          No subs or lineup changes are queued.
        </Text>
      ) : null}

      {expanded && match.status !== 'ended' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: scheduleExpanded }}
          testID="gameday-plan-sub-schedule-toggle"
          onPress={() => setScheduleExpanded((current) => !current)}
          style={[styles.scheduleToggle, { backgroundColor: colors.background, borderColor: colors.border }]}
        >
          <Feather name="clock" size={15} color={colors.primary} />
          <Text style={[styles.scheduleToggleText, { color: colors.foreground }]}>Schedule by minute</Text>
          <Feather name={scheduleExpanded ? 'chevron-up' : 'chevron-down'} size={15} color={colors.mutedForeground} />
        </Pressable>
      ) : null}

      {expanded && scheduleExpanded && match.status !== 'ended' ? (
        <View style={[styles.form, { borderTopColor: colors.border }]}>
          {!field.length ? (
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>
              Select a starting lineup before planning a substitution.
            </Text>
          ) : (
            <>
              <View style={styles.playerRow}>
                {renderPlayerPicker('off')}
                {renderPlayerPicker('on')}
              </View>
              <View style={styles.minuteRow}>
                <View style={styles.minuteCopy}>
                  <Text style={[styles.pickerLabel, { color: colors.foreground }]}>At Match Minute</Text>
                  <Text style={[styles.helper, { color: colors.mutedForeground }]}>
                    You’ll confirm the sub when it’s due.
                  </Text>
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
                  Schedule Substitution
                </Text>
              </Pressable>
            </>
          )}
        </View>
      ) : null}

      {issue ? <Text accessibilityRole="alert" style={[styles.message, { color: colors.destructive }]}>{issue}</Text> : null}
      {notice ? <Text style={[styles.message, { color: colors.primary }]}>{notice}</Text> : null}
    </View>
  );
}

const styles = {
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  collapsedContainer: { alignItems: 'center' as const },
  collapsedToggle: { minWidth: 116, minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6 },
  collapsedToggleText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' as const },
  pendingBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center' as const, justifyContent: 'center' as const },
  pendingBadgeText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' as const },
  headingToggle: { minHeight: 42, width: '100%' as const, borderWidth: 1, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 5, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  headingCopy: { flex: 1, gap: 2 },
  queuedChanges: { gap: 5, paddingTop: 2 },
  queuedHeading: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  heading: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  helper: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  queueButton: { minHeight: 40, paddingHorizontal: 11, borderWidth: 1, borderRadius: 10, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 7 },
  queueButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  scheduleToggle: { minHeight: 38, paddingHorizontal: 10, borderWidth: 1, borderRadius: 10, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 7 },
  scheduleToggleText: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  planRow: { borderTopWidth: 1, paddingTop: 9, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  planCopy: { flex: 1, gap: 2 },
  planTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  smallAction: { minHeight: 34, minWidth: 54, paddingHorizontal: 10, borderWidth: 1, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const },
  smallActionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  removeButton: { width: 34, height: 34, borderWidth: 1, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const },
  form: { borderTopWidth: 1, paddingTop: 10, gap: 10 },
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
