import {
  normalizeAppButtonOutline,
  normalizeAppButtonShape,
  normalizeAppButtonTexture,
} from '@/constants/uiPreferences';
import type {
  BackupRestorePreview,
  BackupRestorePreviewSection,
} from './transferFormat';

function transferRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
    : [];
}

function transferRecordId(record: Record<string, unknown>): string {
  return typeof record.id === 'string' ? record.id : '';
}

function backupItemLabel(record: Record<string, unknown>, fallback: string): string {
  if (typeof record._previewLabel === 'string') return record._previewLabel;
  const scorer = typeof record.scorerName === 'string' ? record.scorerName.trim() : '';
  const player = typeof record.playerName === 'string' ? record.playerName.trim() : '';
  const passer = typeof record.fromPlayerName === 'string' ? record.fromPlayerName.trim() : '';
  const receiver = typeof record.toPlayerName === 'string' ? record.toPlayerName.trim() : '';
  const playerOff = typeof record.playerOffName === 'string' ? record.playerOffName.trim() : '';
  const playerOn = typeof record.playerOnName === 'string' ? record.playerOnName.trim() : '';
  const type = typeof record.type === 'string'
    ? record.type.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    : '';
  const eventTypeLabel = record.type === 'good-pass' ? 'Key pass' : type;
  if (scorer) return `Goal · ${scorer}`;
  if (playerOff || playerOn) return `Substitution · ${playerOff || 'Unknown'} → ${playerOn || 'Unknown'}`;
  if (passer || receiver) return `Pass · ${passer || 'Unknown'} → ${receiver || 'Unknown'}`;
  if (eventTypeLabel && player) return `${eventTypeLabel} · ${player}`;
  const nickname = typeof record.nickname === 'string' ? record.nickname.trim() : '';
  const firstName = typeof record.firstName === 'string' ? record.firstName.trim() : '';
  const lastName = typeof record.lastName === 'string' ? record.lastName.trim() : '';
  const playerName = [firstName, lastName].filter(Boolean).join(' ');
  if (nickname || playerName) {
    const jersey = typeof record.jerseyNumber === 'string' && record.jerseyNumber
      ? ` #${record.jerseyNumber}`
      : '';
    return `${nickname || playerName}${jersey}`;
  }
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  const opponent = typeof record.opponentName === 'string' ? record.opponentName.trim() : '';
  const date = typeof record.date === 'string' ? record.date.trim() : '';
  if (opponent) return [date, `vs ${opponent}`].filter(Boolean).join(' · ');
  return name || (typeof record.label === 'string' ? record.label : '') || `${fallback} ${transferRecordId(record)}`;
}

function stableSerialize(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

function changedRecordFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => (
    !key.startsWith('_') &&
    key !== 'id' &&
    stableSerialize(before[key]) !== stableSerialize(after[key])
  ));
}

function compareBackupRecords(
  label: string,
  existingValue: unknown,
  backupValue: unknown,
  fallback: string,
): BackupRestorePreviewSection {
  const existing = new Map(
    transferRecords(existingValue)
      .filter((record) => transferRecordId(record))
      .map((record) => [transferRecordId(record), record]),
  );
  const incoming = new Map(
    transferRecords(backupValue)
      .filter((record) => transferRecordId(record))
      .map((record) => [transferRecordId(record), record]),
  );
  const section: BackupRestorePreviewSection = {
    label,
    replaced: [],
    added: [],
    removed: [],
    unchanged: 0,
  };

  for (const [id, after] of incoming) {
    const before = existing.get(id);
    if (!before) {
      section.added.push({
        key: id,
        id: typeof after._previewId === 'string' ? after._previewId : id,
        after: backupItemLabel(after, fallback),
      });
      continue;
    }
    const changedFields = changedRecordFields(before, after);
    if (!changedFields.length) {
      section.unchanged += 1;
      continue;
    }
    section.replaced.push({
      key: id,
      id: typeof after._previewId === 'string' ? after._previewId : id,
      before: backupItemLabel(before, fallback),
      after: backupItemLabel(after, fallback),
      changedFields,
    });
  }

  for (const [id, before] of existing) {
    if (!incoming.has(id)) {
      section.removed.push({
        key: id,
        id: typeof before._previewId === 'string' ? before._previewId : id,
        before: backupItemLabel(before, fallback),
      });
    }
  }
  return section;
}

function scopedRosterRecords(data: Record<string, unknown>, field: string, fallback: string) {
  const rosters = transferRecords(data.savedTeams);
  const activeTeamId = typeof data.activeTeamId === 'string' ? data.activeTeamId : '';
  if (!rosters.some((roster) => transferRecordId(roster) === activeTeamId) && Array.isArray(data[field])) {
    rosters.push({ id: '__current-roster__', name: 'Current roster', [field]: data[field] });
  }
  return rosters.flatMap((roster) => {
    const rosterId = transferRecordId(roster);
    const rosterName = typeof roster.name === 'string' && roster.name ? roster.name : 'Season roster';
    return transferRecords(roster[field]).flatMap((record) => {
      const id = transferRecordId(record);
      if (!id) return [];
      return [{
        ...record,
        id: JSON.stringify([rosterId, id]),
        _previewId: id,
        _previewLabel: `${rosterName} · ${backupItemLabel(record, fallback)}`,
      }];
    });
  });
}

function scopedMatchRecords(data: Record<string, unknown>, field: string, fallback: string) {
  const rosters = transferRecords(data.savedTeams);
  const activeTeamId = typeof data.activeTeamId === 'string' ? data.activeTeamId : '';
  if (!rosters.some((roster) => transferRecordId(roster) === activeTeamId) && Array.isArray(data.matches)) {
    rosters.push({ id: '__current-roster__', name: 'Current roster', matches: data.matches });
  }
  return rosters.flatMap((roster) => {
    const rosterId = transferRecordId(roster);
    const rosterName = typeof roster.name === 'string' && roster.name ? roster.name : 'Season roster';
    return transferRecords(roster.matches).flatMap((match) => {
      const matchId = transferRecordId(match);
      if (!matchId) return [];
      return transferRecords(match[field]).flatMap((record) => {
        const eventId = transferRecordId(record);
        if (!eventId) return [];
        return [{
          ...record,
          id: JSON.stringify([rosterId, matchId, eventId]),
          _previewId: eventId,
          _previewLabel: `${rosterName} · ${backupItemLabel(match, 'Match')} · ${backupItemLabel(record, fallback)}`,
        }];
      });
    });
  });
}

const BACKUP_SETTING_LABELS: Record<string, string> = {
  activeTeamId: 'Selected team',
  activeMatchId: 'Selected match',
  darkMode: 'Dark mode',
  colorTheme: 'Color theme',
  dateFormat: 'Date format',
  scoreboardLabelMode: 'Scoreboard labels',
  ourScoreSide: 'Scoreboard side',
  scoreboardLayout: 'Scoreboard layout',
  scoreboardShowPeriod: 'Show half or quarter',
  scoreboardQuickStats: 'Scoreboard counters',
  showEventTrackingHeader: 'Show Track Events heading',
  centerEventTeamLabels: 'Center event team labels',
  otherEventsHeaderMode: 'Other Events heading',
  eventPlayerView: 'Event player view',
  wearableLayout: 'Wear OS layout',
  textSize: 'Text size',
  buttonSpacing: 'Button spacing',
  buttonShape: 'Button shape',
  buttonTexture: 'Button texture',
  buttonOutline: 'Button outline',
  interfaceScale: 'Interface scale',
  tabBarSpacing: 'Tab bar spacing',
  lineupDisplay: 'Lineup display',
  rosterDisplay: 'Roster display',
  clubRestartRules: 'Club restart rules',
};

function backupSettingValueLabel(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'string') return value || 'Not set';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return `${value.length} entries`;
  if (value && typeof value === 'object') return `${Object.keys(value).length} settings`;
  return 'Not set';
}

function backupSettingsRecords(data: Record<string, unknown>) {
  const legacyButtonStyle = data.buttonStyle;
  const settings: Record<string, unknown> = {
    ...data,
    buttonShape: normalizeAppButtonShape(data.buttonShape, legacyButtonStyle),
    buttonTexture: normalizeAppButtonTexture(data.buttonTexture, legacyButtonStyle),
    buttonOutline: normalizeAppButtonOutline(data.buttonOutline, legacyButtonStyle),
  };
  return Object.entries(BACKUP_SETTING_LABELS).map(([key, label]) => ({
    id: key,
    value: settings[key],
    _previewLabel: `${label}: ${backupSettingValueLabel(settings[key])}`,
  }));
}

export function buildBackupRestorePreview(
  existingData: Record<string, unknown>,
  backupData: Record<string, unknown>,
): BackupRestorePreview {
  const currentRosters = transferRecords(existingData.savedTeams);
  const backupRosters = transferRecords(backupData.savedTeams);
  const sections = [
    compareBackupRecords('Season rosters', currentRosters, backupRosters, 'Roster'),
    compareBackupRecords('Custom formations', existingData.customFormations, backupData.customFormations, 'Formation'),
    compareBackupRecords('Clubs', existingData.clubs, backupData.clubs, 'Club'),
    compareBackupRecords('Teams', existingData.teams, backupData.teams, 'Team'),
    compareBackupRecords('Seasons', existingData.seasons, backupData.seasons, 'Season'),
    compareBackupRecords('Players', scopedRosterRecords(existingData, 'players', 'Player'), scopedRosterRecords(backupData, 'players', 'Player'), 'Player'),
    compareBackupRecords('Saved lineups', scopedRosterRecords(existingData, 'savedLineups', 'Lineup'), scopedRosterRecords(backupData, 'savedLineups', 'Lineup'), 'Lineup'),
    compareBackupRecords('Matches', scopedRosterRecords(existingData, 'matches', 'Match'), scopedRosterRecords(backupData, 'matches', 'Match'), 'Match'),
    compareBackupRecords('Goals', scopedMatchRecords(existingData, 'goals', 'Goal'), scopedMatchRecords(backupData, 'goals', 'Goal'), 'Goal'),
    compareBackupRecords('Team events', scopedMatchRecords(existingData, 'actions', 'Event'), scopedMatchRecords(backupData, 'actions', 'Event'), 'Event'),
    compareBackupRecords('Opponent events', scopedMatchRecords(existingData, 'opponentEvents', 'Event'), scopedMatchRecords(backupData, 'opponentEvents', 'Event'), 'Event'),
    compareBackupRecords('Substitutions', scopedMatchRecords(existingData, 'substitutions', 'Substitution'), scopedMatchRecords(backupData, 'substitutions', 'Substitution'), 'Substitution'),
    compareBackupRecords('Planned substitutions', scopedMatchRecords(existingData, 'substitutionPlans', 'Substitution plan'), scopedMatchRecords(backupData, 'substitutionPlans', 'Substitution plan'), 'Substitution plan'),
    compareBackupRecords('Queued lineup changes', scopedMatchRecords(existingData, 'lineupEditPlans', 'Queued lineup change'), scopedMatchRecords(backupData, 'lineupEditPlans', 'Queued lineup change'), 'Queued lineup change'),
    compareBackupRecords('Lineup plans', scopedMatchRecords(existingData, 'lineupPlans', 'Lineup plan'), scopedMatchRecords(backupData, 'lineupPlans', 'Lineup plan'), 'Lineup plan'),
    compareBackupRecords('Lineup changes', scopedMatchRecords(existingData, 'lineupChanges', 'Lineup change'), scopedMatchRecords(backupData, 'lineupChanges', 'Lineup change'), 'Lineup change'),
    compareBackupRecords('Opponents', existingData.opponents, backupData.opponents, 'Opponent'),
    compareBackupRecords('App settings', backupSettingsRecords(existingData), backupSettingsRecords(backupData), 'Setting'),
  ].filter((section) => section.replaced.length || section.added.length || section.removed.length || section.unchanged);
  return {
    sections,
    replaced: sections.reduce((sum, section) => sum + section.replaced.length, 0),
    added: sections.reduce((sum, section) => sum + section.added.length, 0),
    removed: sections.reduce((sum, section) => sum + section.removed.length, 0),
    unchanged: sections.reduce((sum, section) => sum + section.unchanged, 0),
  };
}
