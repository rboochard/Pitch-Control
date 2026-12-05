import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { PlayerBadges } from '@/components/PlayerBadges';
import { rosterIdentityLayout, rosterPlayerName, rosterPositionGroup, type RosterDisplay } from '@/data/rosterDisplay';
import { getOverallRating, type Player } from '@/data/squad';
import { getRatingColor, getRosterDarkRatingColor, ratingScale } from '@/constants/ratingScale';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getInterfaceScaleFactor, scaleUiLayoutMetrics } from '@/constants/uiPreferences';
import { useSquadInterfaceScale } from '@/store/SquadContext';

export function RosterPlayerIdentity({ player, display }: { player: Player; display: RosterDisplay }) {
  const colors = useColors();
  const darkMode = colors.isDarkMode;
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const { box, inlineNumber, inlinePosition, primaryInBox, mainLabel } = rosterIdentityLayout(player, display);
  const overall = mainLabel === 'overall' ? getOverallRating(player) : null;
  const gradientOverall = overall !== null && display.attributeColorMode === 'gradient';
  const group = display.positionGroup ? rosterPositionGroup(player) : null;
  const showDetails = Boolean(inlineNumber || inlinePosition || group || player.leftFoot || player.rightFoot);
  const identityStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.identity) ?? {}, interfaceScale);
  const detailsStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.details) ?? {}, interfaceScale);
  const detailsContentStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.detailsContent) ?? {}, interfaceScale);
  return (
    <>
      {box ? (
        <View style={[
          styles.box,
          mainLabel === 'overall' && !gradientOverall ? styles.overallBox : null,
          gradientOverall ? styles.overallRatingFrame : null,
          {
            minWidth: (mainLabel === 'overall' ? 38 : 48) * interfaceScale,
            minHeight: (mainLabel === 'overall' ? 28 : 32) * interfaceScale,
            width: gradientOverall ? 38 * interfaceScale : undefined,
            height: gradientOverall ? 28 * interfaceScale : undefined,
            padding: gradientOverall ? 2 * interfaceScale : undefined,
            paddingHorizontal: gradientOverall ? 2 * interfaceScale : 6 * interfaceScale,
            paddingVertical: gradientOverall ? 2 * interfaceScale : 2 * interfaceScale,
            borderRadius: 8 * interfaceScale,
            backgroundColor: gradientOverall ? colors.card : colors.primarySoft,
          },
        ]}
          testID={`player-identity-box-${player.id}`}
          accessible accessibilityLabel={mainLabel === 'overall'
            ? `Overall rating ${box}`
            : primaryInBox
              ? `Primary position ${player.primaryPosition || 'not assigned'}`
              : `Jersey number ${player.jerseyNumber || 'not set'}`}>
          {gradientOverall ? (
            <View
              style={[
                styles.overallRatingScore,
                {
                  width: 34 * interfaceScale,
                  height: 24 * interfaceScale,
                  borderRadius: 6 * interfaceScale,
              backgroundColor: darkMode ? getRosterDarkRatingColor(overall) : getRatingColor(overall),
                },
              ]}
              testID={`player-identity-score-${player.id}`}
            >
              <Text style={[styles.boxText, styles.overallBoxText, { color: ratingScale.text }]}>{box}</Text>
            </View>
          ) : (
            <Text style={[
              styles.boxText,
              mainLabel === 'overall' ? styles.overallBoxText : null,
              { color: mainLabel === 'overall' && darkMode ? colors.foreground : colors.primary },
            ]}>{box}</Text>
          )}
        </View>
      ) : null}
      <View style={identityStyle}>
        <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>{rosterPlayerName(player)}</Text>
        {showDetails ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={detailsStyle} contentContainerStyle={detailsContentStyle}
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
  boxText: { fontSize: 24, fontWeight: '800' },
  overallBox: { paddingHorizontal: 5 },
  overallBoxText: { fontSize: 16 },
  overallRatingFrame: { alignItems: 'center', justifyContent: 'center' },
  overallRatingScore: { alignItems: 'center', justifyContent: 'center' },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1, maxWidth: '45%', minWidth: 30, fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  details: { flexGrow: 0, flexShrink: 1, maxWidth: '70%', alignSelf: 'stretch' },
  detailsContent: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 5 },
  number: { fontSize: 14, fontWeight: '800' },
  position: { fontSize: 14, fontWeight: '800' },
  group: { fontSize: 13, fontWeight: '600' },
});
