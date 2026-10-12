import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { PlayerBadges } from '@/components/PlayerBadges';
import { rosterIdentityLayout, rosterPlayerName, rosterPositionGroup, type RosterDisplay } from '@/data/rosterDisplay';
import type { Player } from '@/data/squad';
import { useColors } from '@/hooks/useColors';

export function RosterPlayerIdentity({ player, display }: { player: Player; display: RosterDisplay }) {
  const colors = useColors();
  const { box, inlineNumber, inlinePosition, primaryInBox } = rosterIdentityLayout(player, display);
  const group = display.positionGroup ? rosterPositionGroup(player) : null;
  const showDetails = Boolean(inlineNumber || inlinePosition || group || player.leftFoot || player.rightFoot);
  return (
    <>
      {box ? (
        <View style={[styles.box, { backgroundColor: colors.primarySoft }]}
          testID={`player-identity-box-${player.id}`}
          accessible accessibilityLabel={primaryInBox ? `Primary position ${player.primaryPosition || 'not assigned'}` : `Jersey number ${player.jerseyNumber || 'not set'}`}>
          <Text style={[styles.boxText, { color: colors.foreground }]}>{box}</Text>
        </View>
      ) : null}
      <View style={styles.identity}>
        <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>{rosterPlayerName(player)}</Text>
        {showDetails ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={styles.details} contentContainerStyle={styles.detailsContent}
            testID={`player-identity-details-${player.id}`}>
            {inlineNumber ? <Text style={[styles.number, { color: colors.primary }]}>{inlineNumber}</Text> : null}
            {inlinePosition ? <Text accessibilityLabel={`Primary position ${inlinePosition}`}
              style={[styles.position, { color: colors.primary }]}>{inlinePosition}</Text> : null}
            {group ? <Text accessibilityLabel={`Position group ${group}`}
              style={[styles.group, { color: colors.foreground }]}>{group}</Text> : null}
            <PlayerBadges leftFoot={player.leftFoot} rightFoot={player.rightFoot} />
          </ScrollView>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: 48, minHeight: 32, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  boxText: { fontSize: 22, fontWeight: '800' },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1, maxWidth: '45%', minWidth: 30, fontSize: 17, fontWeight: '800' },
  details: { flexGrow: 0, flexShrink: 1, maxWidth: '70%', alignSelf: 'stretch' },
  detailsContent: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 5 },
  number: { fontSize: 12, fontWeight: '800' },
  position: { fontSize: 12, fontWeight: '800' },
  group: { fontSize: 11, fontWeight: '600' },
});
