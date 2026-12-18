import React from 'react';
import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { contentCardPalette } from '@/components/surfacePalette';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { formatUsPhoneNumber, type ClubRecord, type SeasonRecord, type TeamRecord } from '@/data/organizations';
import type { SavedTeam } from '@/store/squadContextModel';
import { styles } from './teamManagerStyles';
import type { TeamEntityMenu } from './teamManagerModel';

export function TeamEntityDetails({
  openEntityMenu,
  activeClub,
  activeSquad,
  activeSeason,
  activeRoster,
  hasCoachDetails,
  teamSeasonCount,
  activeSeasonRange,
  rosterMatches,
  completedMatchCount,
  scheduledMatchCount,
  inProgressMatchCount,
  colors,
  compactCardStyle,
  onEditClub,
  onEditTeam,
  onEditSeason,
  onAddSeason,
}: {
  openEntityMenu: TeamEntityMenu | null;
  activeClub: ClubRecord | undefined;
  activeSquad: TeamRecord | undefined;
  activeSeason: SeasonRecord | undefined;
  activeRoster: SavedTeam;
  hasCoachDetails: boolean;
  teamSeasonCount: number;
  activeSeasonRange: string;
  rosterMatches: SavedTeam['matches'];
  completedMatchCount: number;
  scheduledMatchCount: number;
  inProgressMatchCount: number;
  colors: ReturnType<typeof useColors>;
  compactCardStyle: ReturnType<typeof useCompactCardStyle>;
  onEditClub: () => void;
  onEditTeam: (team: TeamRecord) => void;
  onEditSeason: (rosterId: string) => void;
  onAddSeason: () => void;
}) {
  return (
        <View style={styles.selectedDetails} testID="team-selected-details">
          {openEntityMenu === 'club' ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-club-section"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]} testID="team-club-heading">
                Club
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${activeClub?.name ?? 'club'}`}
                onPress={onEditClub}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-club-edit"
              >
                <Feather name="edit-2" size={13} color={colors.primary} />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>Edit</Text>
              </Pressable>
            </View>
            <Text numberOfLines={1} style={[styles.entityName, { color: colors.foreground }]} testID="team-club-name">
              {activeClub?.name ?? 'Club not set'}
            </Text>
            {activeClub?.abbreviation ? (
              <Text style={[styles.entityMeta, { color: colors.mutedForeground }]} testID="team-club-code">
                {activeClub.abbreviation}
              </Text>
            ) : null}
            <View style={styles.clubProfileDetails} testID="team-club-profile-details">
              {activeClub?.affiliation ? (
                <View accessibilityLabel={`Club affiliation: ${activeClub.affiliation}`} style={styles.clubProfileLine} testID="team-club-affiliation-row">
                  <Feather name="award" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{activeClub.affiliation}</Text>
                </View>
              ) : null}
              {activeClub?.contactName ? (
                <View accessibilityLabel={`Club contact name: ${activeClub.contactName}`} style={styles.clubProfileLine} testID="team-club-contact-name-row">
                  <Feather name="user" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{activeClub.contactName}</Text>
                </View>
              ) : null}
              {activeClub?.contactPhone ? (
                <View accessibilityLabel={`Club contact phone: ${formatUsPhoneNumber(activeClub.contactPhone)}`} style={styles.clubProfileLine} testID="team-club-contact-phone-row">
                  <Feather name="phone" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{formatUsPhoneNumber(activeClub.contactPhone)}</Text>
                </View>
              ) : null}
              {activeClub?.contactEmail ? (
                <View accessibilityLabel={`Club contact email: ${activeClub.contactEmail}`} style={styles.clubProfileLine} testID="team-club-contact-email-row">
                  <Feather name="mail" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{activeClub.contactEmail}</Text>
                </View>
              ) : null}
              {!activeClub?.affiliation && !activeClub?.contactName && !activeClub?.contactPhone && !activeClub?.contactEmail ? (
                <Text style={[styles.entityEmptyMeta, { color: colors.mutedForeground }]}>Affiliation and contact details not added</Text>
              ) : null}
            </View>
          </View>
          ) : null}

          {openEntityMenu === 'team' ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-coach-contact-section"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Coach contact</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hasCoachDetails ? 'Edit coach contact' : 'Add coach contact'}
                onPress={() => activeSquad && onEditTeam(activeSquad)}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-coach-contact-edit"
              >
                <Feather name={hasCoachDetails ? 'edit-2' : 'plus'} size={13} color={colors.primary} />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>
                  {hasCoachDetails ? 'Edit' : 'Add'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.teamCoachDetails} testID="team-coach-contact-details">
              {!hasCoachDetails ? (
                <Text style={[styles.teamCoachText, { color: colors.mutedForeground }]}>Coach contact not added</Text>
              ) : null}
              {activeSquad?.coachName ? (
                <View style={styles.teamCoachLine} testID="team-coach-contact-name">
                  <Feather name="user" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>{activeSquad.coachName}</Text>
                </View>
              ) : null}
              {activeSquad?.coachPhone ? (
                <View style={styles.teamCoachLine} testID="team-coach-contact-phone">
                  <Feather name="phone" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>{formatUsPhoneNumber(activeSquad.coachPhone)}</Text>
                </View>
              ) : null}
              {activeSquad?.coachEmail ? (
                <View style={styles.teamCoachLine} testID="team-coach-contact-email">
                  <Feather name="mail" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>{activeSquad.coachEmail}</Text>
                </View>
              ) : null}
            </View>
          </View>
          ) : null}

          {openEntityMenu === 'season' ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-season-details"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Season</Text>
              <View style={styles.seasonActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${activeSeason?.name ?? 'season'}`}
                  onPress={() => activeRoster && onEditSeason(activeRoster.id)}
                  style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="team-season-edit-active"
                >
                  <Feather name="edit-2" size={13} color={colors.primary} />
                  <Text style={[styles.entityActionText, { color: colors.primary }]}>Edit</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add season"
                  onPress={onAddSeason}
                  style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="team-add-season"
                >
                  <Feather name="plus" size={13} color={colors.primary} />
                  <Text style={[styles.entityActionText, { color: colors.primary }]}>Add season</Text>
                </Pressable>
              </View>
            </View>
            <Text numberOfLines={1} style={[styles.entityName, { color: colors.foreground }]} testID="team-overview-season">
              {activeSeason?.name ?? 'Season dates not set'}
            </Text>
            <View style={styles.overviewSeasonLine}>
              <Feather name={APP_ICON_REGISTRY.teamPage.season} size={13} color={colors.primary} />
              <Text numberOfLines={1} style={[styles.overviewSeason, { color: colors.mutedForeground }]} testID="team-season-range">
                {activeSeasonRange}
              </Text>
            </View>
            <View style={styles.overviewStats}>
              <View style={styles.overviewStat} testID="team-season-roster">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.roster} size={13} color={colors.mutedForeground} />
                  <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Roster</Text>
                </View>
                <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-season-roster-count">
                  {activeRoster.players.length}
                </Text>
                <Text style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]}>
                  {teamSeasonCount} {teamSeasonCount === 1 ? 'season' : 'seasons'}
                </Text>
              </View>
              <View style={[styles.overviewStatDivider, { backgroundColor: colors.border }]} />
              <View style={styles.overviewStat} testID="team-season-matches">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.matches} size={13} color={colors.mutedForeground} />
                  <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Matches</Text>
                </View>
                <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-season-match-count">
                  {rosterMatches.length}
                </Text>
                <Text numberOfLines={1} style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]} testID="team-season-match-summary">
                  {completedMatchCount} played · {scheduledMatchCount} scheduled{inProgressMatchCount ? ` · ${inProgressMatchCount} in progress` : ''}
                </Text>
              </View>
            </View>
          </View>
          ) : null}
        </View>
  );
}
