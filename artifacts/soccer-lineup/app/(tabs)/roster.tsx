import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayerEditor } from '@/components/PlayerEditor';
import { TeamManager } from '@/components/TeamManager';
import { PlayerTransferModal } from '@/components/PlayerTransferModal';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { exportRosterCsv, parseRosterCsv } from '@/data/rosterCsv';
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
  return (
    player.nickname ||
    [player.firstName, player.lastName].filter(Boolean).join(' ') ||
    'New player'
  );
}

export default function RosterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    players,
    ready,
    storageError,
    addPlayer,
    addPlayers,
    updatePlayer,
    deletePlayer,
    replaceRoster,
  } = useSquad();
  const [search, setSearch] = useState('');
  const [sortExpanded, setSortExpanded] = useState(false);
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
        </View>

        {ready ? <TeamManager /> : null}

        <View
          style={[
            styles.searchField,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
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

        <View style={[styles.sortSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sort roster: ${sortSummary}`}
            accessibilityState={{ expanded: sortExpanded }}
            aria-expanded={sortExpanded}
            onPress={() => setSortExpanded((expanded) => !expanded)}
            style={styles.sortHeader}
            testID="roster-sort-toggle"
          >
            <Feather name="sliders" size={17} color={colors.primary} />
            <View style={styles.sortHeaderCopy}>
              <Text style={[styles.sortTitle, { color: colors.foreground }]}>Sort roster</Text>
              <Text style={[styles.sortSummary, { color: colors.mutedForeground }]}>{sortSummary}</Text>
            </View>
            <Feather name={sortExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
          </Pressable>
          {sortExpanded && (
            <View style={[styles.sortControls, { borderTopColor: colors.border }]}>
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
          )}
        </View>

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
            {filteredPlayers.map((player, index) => (
              <View key={player.id}>
              <PlayerCard
                key={player.id}
                player={player}
                index={index}
                onPress={() => {
                  setEditingPlayer(player);
                  setEditorOpen(true);
                }}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={`Copy or move ${getDisplayName(player)} to another team`}
                onPress={() => setTransferringPlayer(player)}
                style={{ alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 }}
                testID={`transfer-player-${player.id}`}>
                <Feather name="repeat" size={14} color={colors.primary} />
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>Copy or move to team</Text>
              </Pressable>
              </View>
            ))}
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
  index,
  onPress,
}: {
  player: Player;
  index: number;
  onPress: () => void;
}) {
  const colors = useColors();
  const overall = getOverallRating(player);
  const categoryRatings = getCategoryRatings(player.ratings);
  const displayName = getDisplayName(player);
  const subtitle = [player.firstName, player.lastName].filter(Boolean).join(' ');
  const positions = player.coachPositions.length
    ? player.coachPositions
    : player.preferredPositions;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.playerCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
      testID={`player-card-${player.id}`}
    >
      <View style={styles.playerTopRow}>
        <View
          style={[
            styles.jerseyCircle,
            { backgroundColor: player.goalkeeper ? colors.accent : colors.secondary },
          ]}
        >
          <Text
            style={[
              styles.jerseyNumber,
              { color: player.goalkeeper ? colors.accentForeground : colors.primary },
            ]}
          >
            {player.jerseyNumber || '—'}
          </Text>
        </View>
        <View style={styles.playerIdentity}>
          <View style={styles.playerNameRow}>
            <Text numberOfLines={1} style={[styles.playerName, { color: colors.foreground }]}>
              {displayName}
            </Text>
            {player.goalkeeper ? (
              <View style={[styles.goalkeeperTag, { backgroundColor: colors.accent }]}>
                <Feather name="shield" size={10} color={colors.accentForeground} />
                <Text style={[styles.goalkeeperTagText, { color: colors.accentForeground }]}>
                  GK
                </Text>
              </View>
            ) : null}
          </View>
          {subtitle && subtitle !== displayName ? (
            <Text numberOfLines={1} style={[styles.playerSubtitle, { color: colors.mutedForeground }]}>
              {subtitle}
            </Text>
          ) : (
            <Text style={[styles.playerSubtitle, { color: colors.mutedForeground }]}>
              {player.nickname ? 'Nickname' : 'Player profile'}
            </Text>
          )}
        </View>
        <View style={styles.playerRight}>
          <Text style={[styles.overallValue, { color: colors.primary }]}>
            {overall ?? '—'}
          </Text>
          <Text style={[styles.overallLabel, { color: colors.mutedForeground }]}>
              OVR
          </Text>
        </View>
        <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
      </View>

      <View style={[styles.playerDivider, { borderTopColor: colors.border }]} />

      <View style={styles.playerBottomRow}>
        {positions.length ? (
          <View style={styles.playerPositions}>
            {positions.slice(0, 4).map((position) => (
              <View
                key={position}
                style={[styles.positionBadge, { backgroundColor: colors.secondary }]}
              >
                <Text style={[styles.positionBadgeText, { color: colors.secondaryForeground }]}>
                  {position}
                </Text>
              </View>
            ))}
            {positions.length > 4 ? (
              <Text style={[styles.morePositions, { color: colors.mutedForeground }]}>
                +{positions.length - 4}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={[styles.noPositions, { color: colors.mutedForeground }]}>
            Positions not set
          </Text>
        )}
        <View style={styles.ratingPeek}>
          {(['physical', 'offense', 'defense'] as RatingCategory[]).map(
            (category) => (
              <Text
                key={category}
                style={[styles.ratingPeekItem, { color: colors.mutedForeground }]}
              >
                {CATEGORY_LABELS[category].slice(0, 3).toUpperCase()}{' '}
                <Text style={[styles.ratingPeekNumber, { color: colors.foreground }]}>
                  {categoryRatings[category] ?? '—'}
                </Text>
              </Text>
            ),
          )}
        </View>
      </View>
      <View
        style={[
          styles.cardAccent,
          { backgroundColor: index % 3 === 1 ? colors.lime : colors.primary },
        ]}
      />
    </Pressable>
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
  sortSection: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  sortHeader: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 8 },
  sortHeaderCopy: { flex: 1, gap: 2 },
  sortTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  sortSummary: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  sortControls: { borderTopWidth: 1, padding: 12, gap: 13 },
  sortGroup: { gap: 6 },
  sortLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sortChoices: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  sortMetricChoices: { flexWrap: 'nowrap', paddingRight: 14 },
  sortChoice: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderRadius: 9 },
  sortChoiceText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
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
  playerList: { gap: 10 },
  playerCard: {
    borderWidth: 1,
    borderRadius: 17,
    padding: 14,
    overflow: 'hidden',
  },
  playerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  jerseyCircle: {
    width: 45,
    height: 45,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jerseyNumber: { fontSize: 16, fontWeight: '800' },
  playerIdentity: { flex: 1 },
  playerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  playerName: { flexShrink: 1, fontSize: 14, fontWeight: '700' },
  playerSubtitle: { fontSize: TEXT_SIZE.small, marginTop: 3 },
  goalkeeperTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  goalkeeperTagText: { fontSize: 8, fontWeight: '800' },
  playerRight: { alignItems: 'center', minWidth: 33 },
  overallValue: { fontSize: 18, fontWeight: '800' },
  overallLabel: { fontSize: 7, fontWeight: '800', letterSpacing: 0.8, marginTop: 1 },
  playerDivider: { borderTopWidth: 1, marginVertical: 12 },
  playerBottomRow: { minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  playerPositions: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  positionBadge: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6 },
  positionBadgeText: { fontSize: 9, fontWeight: '700' },
  morePositions: { fontSize: 10, fontWeight: '600' },
  noPositions: { flex: 1, fontSize: 10 },
  ratingPeek: { flexDirection: 'row', gap: 7 },
  ratingPeekItem: { fontSize: 8, fontWeight: '700' },
  ratingPeekNumber: { fontSize: 9, fontWeight: '800' },
  cardAccent: {
    position: 'absolute',
    top: 15,
    left: 0,
    width: 3,
    height: 26,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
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