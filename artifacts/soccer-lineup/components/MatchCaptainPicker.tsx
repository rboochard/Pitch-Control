import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { LineupPitch } from '@/components/LineupPitch';
import { PlayerMarker } from '@/components/KitColors';
import { PITCH_ASPECT_RATIO } from '@/components/PitchMarkings';
import { lineupPlayerName } from '@/data/lineupDisplay';
import type { MatchStarter } from '@/data/gameday';
import type { Formation, Player } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

const MAX_CAPTAINS = 3;

function fullPlayerName(player: Player) {
  return player.nickname || [player.firstName, player.lastName].filter(Boolean).join(' ') || 'Player';
}

export function MatchCaptainPicker({
  visible,
  formation,
  fieldPlayers,
  availablePlayers,
  captainPlayerIds,
  savedCaptainPlayerIds,
  onChange,
  onSave,
  onCancel,
}: {
  visible: boolean;
  formation: Formation;
  fieldPlayers: MatchStarter[];
  availablePlayers: Player[];
  captainPlayerIds: string[];
  savedCaptainPlayerIds: string[];
  onChange: (playerIds: string[]) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const colors = useColors();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const { displayKit, lineupDisplay } = useSquad();
  const isWide = windowWidth > windowHeight && windowWidth >= 720;
  const fieldPlayerIds = new Set(fieldPlayers.map(({ playerId }) => playerId));
  const availablePlayerIds = new Set(availablePlayers.map(({ id }) => id));
  const benchPlayers = availablePlayers.filter((player) => !fieldPlayerIds.has(player.id));
  const staleCaptainIds = captainPlayerIds.filter((id) => !availablePlayerIds.has(id));
  const playersById = new Map(availablePlayers.map((player) => [player.id, player]));
  const previewAssignments = Object.fromEntries(
    fieldPlayers.map(({ slotId, playerId }) => [slotId, playerId]),
  );
  const savedIdsMatch = captainPlayerIds.length === savedCaptainPlayerIds.length &&
    captainPlayerIds.every((id, index) => id === savedCaptainPlayerIds[index]);
  const pitchHeight = isWide
    ? Math.max(260, Math.min(windowHeight - 166, 470))
    : Math.max(280, Math.min(windowHeight - 330, 540));
  const pitchWidth = Math.round(pitchHeight * PITCH_ASPECT_RATIO);
  const maxWidth = isWide ? Math.min(windowWidth - 36, 1120) : Math.min(windowWidth - 24, 560);

  const toggleCaptain = (playerId: string) => {
    if (captainPlayerIds.includes(playerId)) {
      onChange(captainPlayerIds.filter((id) => id !== playerId));
    } else if (captainPlayerIds.length < MAX_CAPTAINS) {
      onChange([...captainPlayerIds, playerId]);
    }
  };

  const renderBenchPlayer = (player: Player) => {
    const selected = captainPlayerIds.includes(player.id);
    const disabled = captainPlayerIds.length >= MAX_CAPTAINS && !selected;
    return (
      <Pressable
        key={player.id}
        accessibilityRole="button"
        accessibilityLabel={`${selected ? 'Remove' : 'Select'} ${fullPlayerName(player)} ${selected ? 'as' : 'as a'} match captain`}
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={() => toggleCaptain(player.id)}
        style={[
          styles.benchPlayer,
          {
            backgroundColor: selected ? colors.primarySoft : colors.secondary,
            borderColor: selected ? colors.primary : colors.border,
            opacity: disabled ? 0.48 : 1,
          },
        ]}
        testID={`gameday-captain-bench-${player.id}`}
      >
        <View style={styles.benchMarkerWrap}>
          <PlayerMarker
            shape={lineupDisplay.markerShape}
            color={displayKit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''}
            size={34}
          />
          {selected ? (
            <View style={[styles.benchCaptainBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.captainBadgeText, { color: colors.primaryForeground }]}>C</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.benchCopy}>
          <Text numberOfLines={1} style={[styles.benchName, { color: colors.foreground }]}>
            {lineupPlayerName(player, lineupDisplay)}
          </Text>
          <Text numberOfLines={1} style={[styles.benchMeta, { color: colors.mutedForeground }]}>
            Bench
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={[styles.overlay, { paddingVertical: Math.max(12, Math.min(windowHeight * 0.04, 32)) }]}>
        <View
          style={[
            styles.sheet,
            {
              width: maxWidth,
              maxHeight: windowHeight - 24,
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
          testID="gameday-captain-picker"
        >
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>MATCH LINEUP</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>Assign Captains</Text>
              <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                Choose up to three from the pitch or bench.
              </Text>
            </View>
            <View style={styles.headerActions}>
              <Text style={[styles.selectionCount, { color: colors.primary }]} testID="gameday-captain-draft-count">
                {captainPlayerIds.length}/{MAX_CAPTAINS}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close captain assignment"
                onPress={onCancel}
                style={styles.closeButton}
                testID="gameday-captain-close"
              >
                <Feather name="x" size={21} color={colors.mutedForeground} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            testID="gameday-captain-scroll"
            contentContainerStyle={[
              styles.content,
              isWide && styles.wideContent,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {fieldPlayers.length ? (
              <View style={styles.pitchColumn}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Starting lineup</Text>
                <LineupPitch
                  onSelectSlot={() => {}}
                  pitchSize={{ width: pitchWidth, height: pitchHeight }}
                  previewFormation={formation}
                  previewAssignments={previewAssignments}
                  captainPlayerIds={captainPlayerIds}
                  onSelectCaptain={toggleCaptain}
                  captainLimitReached={captainPlayerIds.length >= MAX_CAPTAINS}
                  testIdPrefix="gameday-captain"
                />
              </View>
            ) : (
              <View style={[styles.emptyLineup, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Feather name="info" size={17} color={colors.primary} />
                <Text style={[styles.emptyLineupText, { color: colors.mutedForeground }]}>
                  Choose a starting lineup before assigning captains.
                </Text>
              </View>
            )}

            <View style={[styles.benchSection, isWide && styles.wideBenchSection]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Bench <Text style={[styles.benchCount, { color: colors.mutedForeground }]}>· {benchPlayers.length}</Text>
              </Text>
              {benchPlayers.length ? (
                <View style={styles.benchGrid}>
                  {benchPlayers.map(renderBenchPlayer)}
                </View>
              ) : (
                <Text style={[styles.emptyBenchText, { color: colors.mutedForeground }]}>
                  No available bench players.
                </Text>
              )}
              {staleCaptainIds.length ? (
                <View style={[styles.staleSection, { borderColor: colors.destructive }]} testID="gameday-captain-stale-list">
                  <Text style={[styles.staleTitle, { color: colors.destructive }]}>Review unavailable captains</Text>
                  <Text style={[styles.staleHelp, { color: colors.mutedForeground }]}>
                    Remove players who are no longer available for this match.
                  </Text>
                  <View style={styles.staleChoices}>
                    {staleCaptainIds.map((id) => (
                      <Pressable
                        key={id}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove unavailable captain ${playersById.has(id) ? fullPlayerName(playersById.get(id)!) : 'player'}`}
                        onPress={() => toggleCaptain(id)}
                        style={[styles.staleChoice, { backgroundColor: colors.secondary }]}
                        testID={`gameday-captain-stale-${id}`}
                      >
                        <Feather name="x-circle" size={14} color={colors.destructive} />
                        <Text numberOfLines={1} style={[styles.staleChoiceText, { color: colors.destructive }]}>
                          {playersById.has(id) ? fullPlayerName(playersById.get(id)!) : 'Unavailable player'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={[styles.footerButton, styles.cancelButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="gameday-captain-cancel"
            >
              <Feather name="x" size={15} color={colors.foreground} />
              <Text style={[styles.footerButtonText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: savedIdsMatch }}
              disabled={savedIdsMatch}
              onPress={onSave}
              style={[
                styles.footerButton,
                styles.saveButton,
                { backgroundColor: colors.primary, borderColor: colors.primary, opacity: savedIdsMatch ? 0.55 : 1 },
              ]}
              testID="gameday-captain-save"
            >
              <Feather name="check" size={15} color={colors.primaryForeground} />
              <Text style={[styles.footerButtonText, { color: colors.primaryForeground }]}>Save</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  sheet: {
    borderWidth: 1,
    borderRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 17,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  headerCopy: { flex: 1, gap: 3 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  title: { fontSize: 21, lineHeight: 26, fontWeight: '800' },
  subtitle: { fontSize: 12, lineHeight: 17 },
  headerActions: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  selectionCount: { fontSize: 14, fontWeight: '800' },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: 16, gap: 18, alignItems: 'center' },
  wideContent: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 22 },
  pitchColumn: { alignItems: 'center', gap: 8 },
  sectionTitle: { alignSelf: 'stretch', fontSize: 14, fontWeight: '700' },
  benchSection: { width: '100%', gap: 10 },
  wideBenchSection: { flex: 1, minWidth: 300, maxWidth: 570, paddingTop: 1 },
  benchCount: { fontSize: 12, fontWeight: '500' },
  benchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  benchPlayer: {
    minHeight: 54,
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 8,
  },
  benchMarkerWrap: { position: 'relative' },
  benchCaptainBadge: {
    position: 'absolute',
    top: -4,
    right: -5,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  captainBadgeText: { fontSize: 10, fontWeight: '900', lineHeight: 12 },
  benchCopy: { flex: 1, minWidth: 0, gap: 2 },
  benchName: { fontSize: 12, fontWeight: '700' },
  benchMeta: { fontSize: 10 },
  emptyLineup: {
    width: '100%',
    minHeight: 74,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 9,
  },
  emptyLineupText: { flex: 1, fontSize: 13, lineHeight: 18 },
  emptyBenchText: { fontSize: 12, lineHeight: 17 },
  staleSection: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 6, marginTop: 4 },
  staleTitle: { fontSize: 12, fontWeight: '800' },
  staleHelp: { fontSize: 11, lineHeight: 15 },
  staleChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 2 },
  staleChoice: { minHeight: 34, borderRadius: 9, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 6 },
  staleChoiceText: { maxWidth: 180, fontSize: 11, fontWeight: '700' },
  footer: {
    flexDirection: 'row',
    padding: 14,
    paddingTop: 11,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.14)',
  },
  footerButton: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  cancelButton: {},
  saveButton: {},
  footerButtonText: { fontSize: 13, fontWeight: '700' },
});
