import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import React, { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayerEditor } from '@/components/PlayerEditor';
import { TeamManager } from '@/components/TeamManager';
import { PlayerTransferModal } from '@/components/PlayerTransferModal';
import { RosterDisplayControls } from '@/components/RosterDisplayControls';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { exportRosterCsv, parseRosterCsv } from '@/data/rosterCsv';
import { getRatingBadgeColor, ratingScale } from '@/constants/ratingScale';
import { ROSTER_RATING_GROUPS, rosterPlayerName, type RosterDisplay } from '@/data/rosterDisplay';
import { getPlayerStatsSeasonId } from '@/data/playerStats';
import {
  RATING_ATTRIBUTES,
  CATEGORY_LABELS,
  createPlayer,
  getCategoryRatings,
  getOverallRating,
  type AttributeKey,
  type Player,
  type RatingCategory,
} from '@/data/squad';
import { sortRosterPlayers } from '@/data/rosterSorting';

function getDisplayName(player: Player) {
  return rosterPlayerName(player);
}

export default function RosterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    players,
    ready,
    storageError,
    rosterDisplay,
    activeTeamId,
    savedTeams,
    seasons,
    addPlayer,
    addPlayers,
    updatePlayer,
    deletePlayer,
    replaceRoster,
  } = useSquad();
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<'search' | 'sort' | 'display' | null>(null);
  const [sortMode, setSortMode] = useState<'name' | 'rating'>('name');
  const [nameField, setNameField] = useState<'firstName' | 'lastName'>('firstName');
  const [nameDirection, setNameDirection] = useState<'asc' | 'desc'>('asc');
  const [sortCategory, setSortCategory] = useState<RatingCategory>('physical');
  const [sortMetric, setSortMetric] = useState<'average' | AttributeKey>('average');
  const [ratingDirection, setRatingDirection] = useState<'asc' | 'desc'>('desc');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [transferringPlayer, setTransferringPlayer] = useState<Player | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const [transferNotice, setTransferNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<Player[] | null>(null);
  const [importIssue, setImportIssue] = useState<string | null>(null);
  const topInset = Platform.OS === 'web' ? 12 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 100 : insets.bottom + 88;

  const filteredPlayers = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const matchesSearch = players
      .filter((player) => {
        const searchable = [
          player.firstName,
          player.lastName,
          player.nickname,
          player.jerseyNumber,
        ]
          .join(' ')
          .toLowerCase();
        return !normalized || searchable.includes(normalized);
      });
    return sortRosterPlayers(matchesSearch, {
      mode: sortMode,
      nameField,
      nameDirection,
      category: sortCategory,
      metric: sortMetric,
      ratingDirection,
    });
  }, [players, search, sortMode, nameField, nameDirection, sortCategory, sortMetric, ratingDirection]);

  const selectedMetricLabel = sortMetric === 'average'
    ? 'Group average'
    : RATING_ATTRIBUTES[sortCategory].find(({ key }) => key === sortMetric)?.label ?? 'Group average';
  const sortSummary = sortMode === 'name'
    ? `${nameField === 'firstName' ? 'First name' : 'Last name'} · ${nameDirection === 'asc' ? 'A–Z' : 'Z–A'}`
    : `${CATEGORY_LABELS[sortCategory]} · ${selectedMetricLabel} · ${ratingDirection === 'desc' ? 'High to low' : 'Low to high'}`;

  const sortChoice = (label: string, selected: boolean, onPress: () => void, testID: string) => (
    <Pressable
      key={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={[
        styles.sortChoice,
        {
          backgroundColor: selected ? colors.primary : colors.secondary,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
      testID={testID}
    >
      <Text style={[styles.sortChoiceText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
        {label}
      </Text>
    </Pressable>
  );

  const openNewPlayer = () => {
    setEditingPlayer(createPlayer());
    setEditorOpen(true);
  };

  const closeEditor = () => setEditorOpen(false);

  const savePlayer = (player: Player) => {
    if (players.some((existing) => existing.id === player.id)) {
      updatePlayer(player);
    } else {
      addPlayer(player);
    }
    setEditorOpen(false);
  };

  const removePlayer = (playerId: string) => {
    deletePlayer(playerId);
    setEditorOpen(false);
  };

  const exportCsv = async () => {
    setCsvBusy(true);
    setTransferNotice(null);
    try {
      const csv = exportRosterCsv(players);
      const filename = `team-roster-${new Date().toISOString().slice(0, 10)}.csv`;
      if (Platform.OS === 'web') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const directory = FileSystem.cacheDirectory;
        if (!directory) throw new Error('This device does not have a writable file location.');
        const uri = `${directory}${filename}`;
        await FileSystem.writeAsStringAsync(uri, csv, { encoding: 'utf8' });
        if (!(await Sharing.isAvailableAsync())) {
          throw new Error('File sharing is unavailable on this device.');
        }
        await Sharing.shareAsync(uri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export roster CSV',
          UTI: 'public.comma-separated-values-text',
        });
      }
      setTransferNotice({
        kind: 'success',
        text: `${players.length} ${players.length === 1 ? 'player' : 'players'} exported as CSV.`,
      });
    } catch (error) {
      setTransferNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not export the roster CSV.',
      });
    } finally {
      setCsvBusy(false);
    }
  };

  const selectCsv = async () => {
    setCsvBusy(true);
    setTransferNotice(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const csv =
        Platform.OS === 'web' && asset.file
          ? await asset.file.text()
          : await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
      const importedPlayers = parseRosterCsv(csv);
      setImportIssue(null);
      setPendingImport(importedPlayers);
    } catch (error) {
      setTransferNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not read that CSV file.',
      });
    } finally {
      setCsvBusy(false);
    }
  };

  const addImportedPlayers = () => {
    if (!pendingImport) return;
    const existingIds = new Set(players.map((player) => player.id));
    const additions = pendingImport.filter((player) => !existingIds.has(player.id));
    const jerseyNumbers = new Set(
      players.map((player) => player.jerseyNumber.trim()).filter(Boolean),
    );
    const conflict = additions.find(
      (player) => player.jerseyNumber && jerseyNumbers.has(player.jerseyNumber),
    );
    if (conflict) {
      setImportIssue(
        `Jersey number ${conflict.jerseyNumber} is already in this roster. Choose “Replace roster” or edit the CSV.`,
      );
      return;
    }
    if (!additions.length) {
      setTransferNotice({ kind: 'success', text: 'All imported player IDs are already in this roster.' });
    } else {
      addPlayers(additions);
      setTransferNotice({
        kind: 'success',
        text: `Added ${additions.length} ${additions.length === 1 ? 'player' : 'players'} to the roster.`,
      });
    }
    setPendingImport(null);
  };

  const replaceImportedRoster = () => {
    if (!pendingImport) return;
    replaceRoster(pendingImport);
    setTransferNotice({
      kind: 'success',
      text: `Roster replaced with ${pendingImport.length} imported ${pendingImport.length === 1 ? 'player' : 'players'}.`,
    });
    setPendingImport(null);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset + 4, paddingBottom: bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headingRow}>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              PITCH CONTROL
            </Text>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Roster
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {players.length === 1 ? '1 player' : `${players.length} players`}
              {' · '}
              stored on this device
            </Text>
          </View>
          <View style={styles.headerActions}>
            {players.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add player"
                onPress={openNewPlayer}
                style={[styles.addButton, { backgroundColor: colors.primary }]}
                testID="add-player"
              >
                <Feather name="plus" size={19} color={colors.primaryForeground} />
                <Text style={[styles.addButtonText, { color: colors.primaryForeground }]}>
                  Add player
                </Text>
              </Pressable>
            ) : null}
            <SettingsShortcut />
          </View>
        </View>

        {ready ? <TeamManager /> : null}

        <View style={styles.rosterToolbar}>
          {([
            { id: 'search', label: 'Search', icon: 'search' },
            { id: 'sort', label: 'Sort', icon: 'sliders' },
            { id: 'display', label: 'Display', icon: 'eye' },
          ] as const).map((tool) => {
            const expanded = activeTool === tool.id;
            const summary = tool.id === 'sort'
              ? `, ${sortSummary}`
              : tool.id === 'search' && search
                ? `, ${search} active`
                : '';
            return (
              <Pressable
                key={tool.id}
                accessibilityRole="button"
                accessibilityLabel={`${tool.label}${summary}`}
                accessibilityState={{ expanded }}
                aria-expanded={expanded}
                onPress={() => setActiveTool((current) => current === tool.id ? null : tool.id)}
                style={[
                  styles.rosterToolButton,
                  {
                    backgroundColor: expanded ? colors.secondary : colors.card,
                    borderColor: expanded ? colors.primary : colors.border,
                  },
                ]}
                testID={`roster-${tool.id}-toggle`}
              >
                <Feather
                  name={tool.icon}
                  size={15}
                  color={expanded ? colors.primary : colors.mutedForeground}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.rosterToolLabel, { color: colors.foreground }]}
                >
                  {tool.label}
                </Text>
                <Feather
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={colors.mutedForeground}
                />
              </Pressable>
            );
          })}
        </View>

        {activeTool === 'search' ? (
          <View style={[styles.searchField, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="search" size={17} color={colors.mutedForeground} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search your roster"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.foreground }]}
              testID="roster-search"
            />
            {search ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear roster search"
                onPress={() => setSearch('')}
                hitSlop={8}
              >
                <Feather name="x-circle" size={17} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {activeTool === 'sort' ? (
          <View style={[styles.toolPanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sortControls}>
              <View style={styles.sortGroup}>
                <Text style={[styles.sortLabel, { color: colors.foreground }]}>Sort by</Text>
                <View style={styles.sortChoices}>
                  {sortChoice('Name', sortMode === 'name', () => setSortMode('name'), 'roster-sort-mode-name')}
                  {sortChoice('Ratings', sortMode === 'rating', () => setSortMode('rating'), 'roster-sort-mode-ratings')}
                </View>
              </View>
              {sortMode === 'name' ? (
                <>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Name field</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('First name', nameField === 'firstName', () => setNameField('firstName'), 'roster-sort-name-first')}
                      {sortChoice('Last name', nameField === 'lastName', () => setNameField('lastName'), 'roster-sort-name-last')}
                    </View>
                  </View>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Order</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('A–Z', nameDirection === 'asc', () => setNameDirection('asc'), 'roster-sort-name-asc')}
                      {sortChoice('Z–A', nameDirection === 'desc', () => setNameDirection('desc'), 'roster-sort-name-desc')}
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Attribute group</Text>
                    <View style={styles.sortChoices}>
                      {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[]).map((category) => sortChoice(
                        CATEGORY_LABELS[category],
                        sortCategory === category,
                        () => {
                          setSortCategory(category);
                          setSortMetric('average');
                        },
                        `roster-sort-category-${category}`,
                      ))}
                    </View>
                  </View>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Value to sort by</Text>
                    <ScrollView
                      horizontal
                      nestedScrollEnabled
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={[styles.sortChoices, styles.sortMetricChoices]}
                    >
                      {sortChoice('Group average', sortMetric === 'average', () => setSortMetric('average'), 'roster-sort-metric-average')}
                      {RATING_ATTRIBUTES[sortCategory].map(({ key, label }) => sortChoice(
                        label,
                        sortMetric === key,
                        () => setSortMetric(key),
                        `roster-sort-attribute-${key}`,
                      ))}
                    </ScrollView>
                  </View>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Order</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('High to low', ratingDirection === 'desc', () => setRatingDirection('desc'), 'roster-sort-rating-desc')}
                      {sortChoice('Low to high', ratingDirection === 'asc', () => setRatingDirection('asc'), 'roster-sort-rating-asc')}
                    </View>
                  </View>
                </>
              )}
            </View>
          </View>
        ) : null}

        {ready && activeTool === 'display' ? <RosterDisplayControls /> : null}

        {transferNotice ? (
          <View
            style={[
              styles.transferNotice,
              {
                backgroundColor:
                  transferNotice.kind === 'error' ? colors.warningSurface : colors.accent,
              },
            ]}
          >
            <Feather
              name={transferNotice.kind === 'error' ? 'alert-circle' : 'check-circle'}
              size={15}
              color={transferNotice.kind === 'error' ? colors.destructive : colors.accentForeground}
            />
            <Text
              style={[
                styles.transferNoticeText,
                {
                  color:
                    transferNotice.kind === 'error'
                      ? colors.foreground
                      : colors.accentForeground,
                },
              ]}
            >
              {transferNotice.text}
            </Text>
          </View>
        ) : null}

        {storageError ? (
          <View style={[styles.storageWarning, { backgroundColor: colors.warningSurface }]}>
            <Feather name="alert-circle" size={16} color={colors.destructive} />
            <Text style={[styles.storageWarningText, { color: colors.foreground }]}>
              {storageError}
            </Text>
          </View>
        ) : null}

        {!ready ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
              Loading the saved roster
            </Text>
          </View>
        ) : filteredPlayers.length ? (
          <View style={styles.playerList}>
            {filteredPlayers.map((player) => {
              const seasonId = getPlayerStatsSeasonId(player, activeTeamId, savedTeams, seasons);
              return (
                <PlayerCard
                  key={player.id}
                  player={player}
                  display={rosterDisplay}
                  onPress={() => {
                    setEditingPlayer(player);
                    setEditorOpen(true);
                  }}
                  onTransfer={() => setTransferringPlayer(player)}
                  onShowStats={seasonId
                    ? () => router.push({
                        pathname: '/stats',
                        params: {
                          seasonId,
                          identityId: player.identityId || player.id,
                        },
                      })
                    : undefined}
                />
              );
            })}
          </View>
        ) : players.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIcon, { backgroundColor: colors.accent }]}>
              <Feather name="users" size={22} color={colors.accentForeground} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              Start with your players
            </Text>
            <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>
              Add names, positions, and ratings to build a roster you can use for
              every lineup.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={openNewPlayer}
              style={[styles.emptyAction, { backgroundColor: colors.primary }]}
              testID="empty-roster-add"
            >
              <Feather name="plus" size={17} color={colors.primaryForeground} />
              <Text style={[styles.emptyActionText, { color: colors.primaryForeground }]}>
                Add your first player
              </Text>
            </Pressable>
          </View>
        ) : (
          <View
            style={[
              styles.noResults,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Feather name="search" size={20} color={colors.mutedForeground} />
            <Text style={[styles.noResultsText, { color: colors.mutedForeground }]}>
              No players match “{search}”
            </Text>
          </View>
        )}

        <View style={[styles.csvFooter, { borderTopColor: colors.border }]}>
          <Text style={[styles.csvFooterTitle, { color: colors.mutedForeground }]}>
            Roster files
          </Text>
          <View style={styles.csvActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export roster as CSV"
              disabled={csvBusy}
              onPress={exportCsv}
              style={[
                styles.csvButton,
                { backgroundColor: colors.secondary, opacity: csvBusy ? 0.6 : 1 },
              ]}
              testID="export-roster-csv"
            >
              <Feather name="download" size={15} color={colors.secondaryForeground} />
              <Text style={[styles.csvButtonText, { color: colors.secondaryForeground }]}>
                Export CSV
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Import roster from CSV"
              disabled={csvBusy}
              onPress={selectCsv}
              style={[
                styles.csvButton,
                { backgroundColor: colors.secondary, opacity: csvBusy ? 0.6 : 1 },
              ]}
              testID="import-roster-csv"
            >
              {csvBusy ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Feather name="upload" size={15} color={colors.primary} />
              )}
              <Text style={[styles.csvButtonText, { color: colors.secondaryForeground }]}>
                Import CSV
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {editorOpen && editingPlayer ? (
        <PlayerEditor
          key={editingPlayer.id}
          initialPlayer={
            players.some((player) => player.id === editingPlayer.id)
              ? editingPlayer
              : null
          }
          players={players}
          onClose={closeEditor}
          onSave={savePlayer}
          onDelete={
            players.some((player) => player.id === editingPlayer.id)
              ? removePlayer
              : undefined
          }
        />
      ) : null}

      <RosterImportModal
        players={pendingImport}
        existingCount={players.length}
        issue={importIssue}
        onAdd={addImportedPlayers}
        onReplace={replaceImportedRoster}
        onClose={() => {
          setPendingImport(null);
          setImportIssue(null);
        }}
      />
      {transferringPlayer ? (
        <PlayerTransferModal
          key={transferringPlayer.id}
          player={transferringPlayer}
          onClose={() => setTransferringPlayer(null)}
          onTransferred={(text) => setTransferNotice({ kind: 'success', text })}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function RosterImportModal({
  players,
  existingCount,
  issue,
  onAdd,
  onReplace,
  onClose,
}: {
  players: Player[] | null;
  existingCount: number;
  issue: string | null;
  onAdd: () => void;
  onReplace: () => void;
  onClose: () => void;
}) {
  const colors = useColors();
  return (
    <Modal
      visible={players !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.importOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.importCard,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={[styles.importIcon, { backgroundColor: colors.accent }]}>
            <Feather name="upload" size={19} color={colors.accentForeground} />
          </View>
          <Text style={[styles.importTitle, { color: colors.foreground }]}>
            Import roster
          </Text>
          <Text style={[styles.importCopy, { color: colors.mutedForeground }]}>
            {players?.length ?? 0} {(players?.length ?? 0) === 1 ? 'player' : 'players'} found.
            {' '}The file includes player details, positions, goalkeeper eligibility, and all ratings.
          </Text>
          <Text style={[styles.importHint, { color: colors.mutedForeground }]}>
            Add skips player IDs already in your roster. Replacing clears players not included in the CSV.
          </Text>
          {issue ? (
            <View style={[styles.importIssue, { backgroundColor: colors.warningSurface }]}>
              <Feather name="alert-circle" size={14} color={colors.destructive} />
              <Text style={[styles.importIssueText, { color: colors.foreground }]}>
                {issue}
              </Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={onAdd}
            style={[styles.importPrimary, { backgroundColor: colors.primary }]}
            testID="import-add-players"
          >
            <Feather name="user-plus" size={16} color={colors.primaryForeground} />
            <Text style={[styles.importPrimaryText, { color: colors.primaryForeground }]}>
              Add to current roster
            </Text>
          </Pressable>
          {existingCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={onReplace}
              style={[
                styles.importReplace,
                { borderColor: colors.destructive, backgroundColor: colors.card },
              ]}
              testID="import-replace-roster"
            >
              <Feather name="refresh-cw" size={15} color={colors.destructive} />
              <Text style={[styles.importReplaceText, { color: colors.destructive }]}>
                Replace current roster
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={styles.importCancel}
            testID="import-cancel"
          >
            <Text style={[styles.importCancelText, { color: colors.mutedForeground }]}>
              Cancel
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function PlayerCard({
  player,
  display,
  onPress,
  onTransfer,
  onShowStats,
}: {
  player: Player;
  display: RosterDisplay;
  onPress: () => void;
  onTransfer: () => void;
  onShowStats?: () => void;
}) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const overall = getOverallRating(player);
  const categoryRatings = getCategoryRatings(player.ratings);
  const visibleGroups = ROSTER_RATING_GROUPS.filter((group) => display.attributeGroups[group]);
  const preferredFoot = player.leftFoot && player.rightFoot
    ? 'Both'
    : player.leftFoot
      ? 'Left'
      : player.rightFoot
        ? 'Right'
        : 'Not set';
  const shortCategory: Record<RatingCategory, string> = {
    physical: 'PHY',
    offense: 'OFF',
    defense: 'DEF',
    technical: 'TEC',
    mental: 'MEN',
    goalkeeper: 'GK',
  };

  return (
    <View
      style={[
        styles.playerCard,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`player-card-container-${player.id}`}
    >
      <View style={styles.playerTopRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${getDisplayName(player)}`}
          onPress={onPress}
          style={({ pressed }) => [styles.playerSummary, { opacity: pressed ? 0.78 : 1 }]}
          testID={`player-card-${player.id}`}
        >
          {display.number ? (
            <View
              style={[
                styles.jerseyBadge,
                { backgroundColor: player.goalkeeper ? colors.primary : colors.secondary },
              ]}
            >
              <Text style={[styles.jerseyNumber, { color: player.goalkeeper ? colors.primaryForeground : colors.foreground }]}>
                #{player.jerseyNumber || '—'}
              </Text>
            </View>
          ) : null}
          <View style={styles.playerIdentity}>
            <Text numberOfLines={1} style={[styles.playerName, { color: colors.foreground }]}>
              {rosterPlayerName(player)}
            </Text>
          </View>
          {display.overall ? (
            <View style={styles.playerRight}>
              <Text style={[styles.overallValue, { color: colors.primary }]}>{overall ?? '—'}</Text>
              <Text style={[styles.overallLabel, { color: colors.mutedForeground }]}>OVR</Text>
            </View>
          ) : null}
        </Pressable>
        {onShowStats ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Show stats for ${getDisplayName(player)}`}
            onPress={onShowStats}
            hitSlop={8}
            style={({ pressed }) => [styles.statsButton, { opacity: pressed ? 0.58 : 1 }]}
            testID={`player-stats-${player.id}`}
          >
            <Feather name="bar-chart-2" size={15} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.ratingSummaryRow}>
        <View style={styles.ratingBadges}>
          {visibleGroups.map((category) => {
            const value = categoryRatings[category];
            const ratingBackground = value === null
              ? colors.muted
              : display.attributeColorMode === 'theme'
                ? colors.primary
                : getRatingBadgeColor(value);
            const ratingTextColor = value === null
              ? colors.mutedForeground
              : display.attributeColorMode === 'theme'
                ? colors.primaryForeground
                : ratingScale.badgeText;
            return (
              <View
                key={category}
                style={[styles.compactRating, { backgroundColor: colors.secondary }]}
              >
                <Text numberOfLines={1} style={[styles.compactRatingLabel, { color: colors.foreground }]}>
                  {shortCategory[category]}
                </Text>
                <View style={[
                  styles.compactRatingValueBox,
                  { backgroundColor: ratingBackground },
                ]}>
                  <Text style={[
                    styles.compactRatingValue,
                    { color: ratingTextColor },
                  ]}>
                    {value ?? '—'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? 'Hide' : 'Show'} more information for ${getDisplayName(player)}`}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [
            styles.expandButton,
            { backgroundColor: colors.secondary, opacity: pressed ? 0.72 : 1 },
          ]}
          testID={`expand-player-${player.id}`}
        >
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.foreground} />
        </Pressable>
      </View>

      {display.positions ? (
        <Text numberOfLines={1} style={[styles.positionSummary, { color: colors.mutedForeground }]}>
          Positions · {player.preferredPositions.join(', ') || 'Not set'}
        </Text>
      ) : null}

      {expanded ? (
        <>
          <View style={[styles.playerDivider, { borderTopColor: colors.border }]} />
          <View style={styles.playerDetails}>
            <View style={styles.detailBadges}>
              <View style={[styles.detailBadge, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  First name · {player.firstName || 'Not set'}
                </Text>
              </View>
              <View style={[styles.detailBadge, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Nickname · {player.nickname || 'Not set'}
                </Text>
              </View>
              <View style={[styles.detailBadge, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Last name · {player.lastName || 'Not set'}
                </Text>
              </View>
              <View style={[styles.detailBadge, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Experience · {player.yearsExperience === null ? 'Not set' : `${player.yearsExperience} yrs`}
                </Text>
              </View>
              <View style={[styles.detailBadge, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>Foot · {preferredFoot}</Text>
              </View>
              {player.goalkeeper ? (
                <View style={[styles.detailBadge, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.detailText, { color: colors.primaryForeground }]}>Goalkeeper</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.positionDetails}>
              <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
                Player positions · {player.preferredPositions.join(', ') || 'Not set'}
              </Text>
              <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
                Coach positions · {player.coachPositions.join(', ') || 'Not set'}
              </Text>
            </View>
            <View style={styles.playerActions}>
              <Pressable
                accessibilityRole="button"
                onPress={onPress}
                style={[styles.playerAction, { backgroundColor: colors.primary }]}
                testID={`edit-player-${player.id}`}
              >
                <Feather name="edit-2" size={13} color={colors.primaryForeground} />
                <Text style={[styles.playerActionText, { color: colors.primaryForeground }]}>Edit player</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy or move ${getDisplayName(player)} to another team`}
                onPress={onTransfer}
                style={[styles.playerAction, { backgroundColor: colors.secondary }]}
                testID={`transfer-player-${player.id}`}
              >
                <Feather name="repeat" size={14} color={colors.foreground} />
                <Text style={[styles.playerActionText, { color: colors.foreground }]}>Copy or move</Text>
              </Pressable>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 17, gap: 15 },
  headingRow: {
    minHeight: 80,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headingCopy: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: 1.5 },
  title: { fontSize: TEXT_SIZE.page, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: -0.5, marginTop: 3 },
  subtitle: { fontSize: TEXT_SIZE.small, marginTop: 4 },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 41,
    borderRadius: 12,
  },
  addButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  rosterToolbar: { flexDirection: 'row', gap: 7 },
  rosterToolButton: {
    flex: 1,
    minWidth: 0,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 11,
  },
  rosterToolLabel: { flexShrink: 1, fontSize: 11, fontWeight: TEXT_WEIGHT.bold },
  toolPanel: {
    borderWidth: 1,
    borderRadius: 13,
    overflow: 'hidden',
  },
  searchField: {
    height: 46,
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, fontSize: TEXT_SIZE.body, height: '100%' },
  sortControls: { padding: 12, gap: 13 },
  sortGroup: { gap: 6 },
  sortLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sortChoices: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  sortMetricChoices: { flexWrap: 'nowrap', paddingRight: 14 },
  sortChoice: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderRadius: 9 },
  sortChoiceText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  csvFooter: { marginTop: 4, paddingTop: 11, borderTopWidth: 1, gap: 8 },
  csvFooterTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  csvActions: { flexDirection: 'row', gap: 9 },
  csvButton: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 12,
  },
  csvButtonText: { fontSize: 11, fontWeight: '700' },
  transferNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 11,
  },
  transferNoticeText: { flex: 1, fontSize: 11, lineHeight: 16 },
  storageWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 11,
  },
  storageWarningText: { flex: 1, fontSize: 11, lineHeight: 16 },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 50 },
  loadingText: { fontSize: 12 },
  playerList: { gap: 7 },
  playerCard: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 4,
  },
  playerTopRow: { flexDirection: 'row', alignItems: 'center' },
  playerSummary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  statsButton: { width: 30, height: 34, alignItems: 'center', justifyContent: 'center' },
  jerseyBadge: {
    minWidth: 42,
    height: 38,
    paddingHorizontal: 5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jerseyNumber: { fontSize: 15, fontWeight: '800' },
  playerIdentity: { flex: 1, minWidth: 0 },
  playerName: { fontSize: 17, fontWeight: '800' },
  playerRight: { alignItems: 'center', minWidth: 38 },
  overallValue: { fontSize: 18, lineHeight: 20, fontWeight: '800' },
  overallLabel: { fontSize: 8, fontWeight: '800', letterSpacing: 0.8, marginTop: 1 },
  ratingSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ratingBadges: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'nowrap', gap: 2 },
  compactRating: {
    flex: 1,
    minWidth: 0,
    minHeight: 29,
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 2,
    paddingVertical: 3,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactRatingLabel: { flexShrink: 1, minWidth: 0, fontSize: 8, lineHeight: 10, fontWeight: '800', letterSpacing: 0.1 },
  compactRatingValueBox: { flexShrink: 0, minWidth: 22, height: 20, paddingHorizontal: 2, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  compactRatingValue: { fontSize: 9, lineHeight: 11, fontWeight: '800' },
  expandButton: { width: 28, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  positionSummary: { fontSize: 10, lineHeight: 13 },
  playerDivider: { borderTopWidth: 1, marginVertical: 2 },
  playerDetails: { gap: 8 },
  detailBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  detailBadge: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 7 },
  detailText: { fontSize: 9, lineHeight: 13 },
  positionDetails: { gap: 3 },
  playerActions: { flexDirection: 'row', gap: 7 },
  playerAction: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  playerActionText: { fontSize: 10, fontWeight: '700' },
  emptyCard: {
    minHeight: 265,
    padding: 23,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  emptyCopy: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 270, marginTop: 8 },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 43,
    paddingHorizontal: 15,
    borderRadius: 12,
    marginTop: 19,
  },
  emptyActionText: { fontSize: 12, fontWeight: '700' },
  noResults: {
    minHeight: 120,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  noResultsText: { fontSize: 12 },
  importOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    backgroundColor: 'rgba(13, 26, 17, 0.48)',
  },
  importCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
  },
  importIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  importTitle: { fontSize: 19, fontWeight: '800' },
  importCopy: { fontSize: 12, lineHeight: 18, marginTop: 7 },
  importHint: { fontSize: 10, lineHeight: 15, marginTop: 8 },
  importIssue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 10,
    padding: 9,
    marginTop: 12,
  },
  importIssueText: { flex: 1, fontSize: 10, lineHeight: 15 },
  importPrimary: {
    minHeight: 45,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    borderRadius: 12,
    marginTop: 16,
  },
  importPrimaryText: { fontSize: 12, fontWeight: '700' },
  importReplace: {
    minHeight: 43,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
  },
  importReplaceText: { fontSize: 11, fontWeight: '700' },
  importCancel: { alignItems: 'center', paddingVertical: 12, marginTop: 3 },
  importCancelText: { fontSize: 11, fontWeight: '600' },
});