import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { type Player } from '@/data/squad';
import { formatSeasonRosterPath } from '@/data/organizations';

export function PlayerTransferModal({
  player, onClose, onTransferred,
}: {
  player: Player;
  onClose: () => void;
  onTransferred: (message: string) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { savedTeams, activeTeamId, transferPlayer, clubs, teams: squads, seasons } = useSquad();
  const teams = savedTeams.filter((team) => team.id !== activeTeamId);
  const [targetId, setTargetId] = useState<string | null>(teams[0]?.id ?? null);
  const [issue, setIssue] = useState<string | null>(null);
  const name = player.nickname || [player.firstName, player.lastName].filter(Boolean).join(' ');
  const transfer = (mode: 'copy' | 'move') => {
    if (!targetId) return;
    const error = transferPlayer(player.id, targetId, mode);
    setIssue(error);
    if (!error) {
      const target = teams.find((team) => team.id === targetId);
      const targetName = target ? formatSeasonRosterPath(target, clubs, squads, seasons) : 'the other roster';
      onTransferred(`${name} ${mode === 'copy' ? 'copied' : 'moved'} to ${targetName}.`);
      onClose();
    }
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close transfer" />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.row}>
            <Text style={[styles.title, { color: colors.foreground, flex: 1 }]}>{name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close transfer" onPress={onClose} style={styles.close}>
              <Feather name="x" size={20} color={colors.foreground} />
            </Pressable>
          </View>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Choose a destination season roster. All player details and ratings are preserved.
          </Text>
          <ScrollView style={{ maxHeight: 260 }}>
            {teams.map((team) => (
              <Pressable key={team.id} accessibilityRole="button" onPress={() => { setTargetId(team.id); setIssue(null); }}
                style={[styles.team, { borderColor: targetId === team.id ? colors.primary : colors.border }]}
                testID={`transfer-destination-${team.id}`}>
                <Feather name={targetId === team.id ? 'check-circle' : 'circle'} size={18} color={colors.primary} />
                <Text style={[styles.teamName, { color: colors.foreground }]}>{formatSeasonRosterPath(team, clubs, squads, seasons)}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {!teams.length ? <Text style={[styles.hint, { color: colors.mutedForeground }]}>Create another season roster first.</Text> : null}
          {issue ? <Text style={[styles.hint, { color: colors.destructive }]}>{issue}</Text> : null}
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Copy keeps the player here. Move removes the player from this roster and its lineup.
          </Text>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" disabled={!targetId} onPress={() => transfer('copy')}
              style={[styles.action, { backgroundColor: colors.secondary, opacity: targetId ? 1 : 0.4 }]} testID="copy-player-to-team">
              <Text style={[styles.teamName, { color: colors.secondaryForeground }]}>Copy player</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!targetId} onPress={() => transfer('move')}
              style={[styles.action, { backgroundColor: colors.primary, opacity: targetId ? 1 : 0.4 }]} testID="move-player-to-team">
              <Text style={[styles.teamName, { color: colors.primaryForeground }]}>Move player</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: 12, lineHeight: 18 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  team: { borderWidth: 1, borderRadius: 10, flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8 },
  teamName: { fontSize: 13, fontWeight: '700' },
  action: { flex: 1, minHeight: 44, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
