import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { decryptLocalData, encryptLocalData } from './localDataEncryption';
import {
  performanceNow,
  recordPersistenceFailure,
  recordPersistenceMeasurement,
  recordStartupFailure,
  recordStartupMeasurement,
  utf8ByteLength,
} from './performanceDiagnostics';

const LEGACY_STORAGE_KEY = 'soccer-lineup.local-data.v1';
const MANIFEST_STORAGE_KEY = 'soccer-lineup.local-data.v2.manifest';
const STORAGE_PREFIX = 'soccer-lineup.local-data.v2.';

const SNAPSHOT_KEYS = [
  'players',
  'formationId',
  'tactics',
  'phases',
  'kit',
  'ageGroup',
  'modelProfile',
  'assignments',
  'keeperAtTop',
  'savedLineups',
  'activeLineupId',
  'matches',
  'practiceSessions',
  'nextGameNumber',
  'activeMatchId',
] as const;
const SNAPSHOT_KEY_SET = new Set<string>(SNAPSHOT_KEYS);

type DataRecord = Record<string, unknown>;
type TeamRecord = DataRecord & { id: string };
type TeamManifestEntry = {
  id: string;
  hash: string;
  // Version 3 keeps one slice per match, in this order. Version 2 has no list.
  matchIds?: string[];
};
type StorageManifest = {
  // 2 = whole match history in one slice, 3 = one slice per match.
  version: 2 | 3;
  slices: Record<string, string>;
  teams: TeamManifestEntry[];
  activeMatchIds?: string[];
};
type SliceCache = {
  refs: unknown[];
  key: string;
};
type PersistenceCache = {
  manifest: StorageManifest;
  slices: Map<string, SliceCache>;
};
type PersistStats = {
  bytesWritten: number;
  serializationMs: number;
  encryptionMs: number;
  storageWriteMs: number;
  slicesWritten: number;
  slicesSkipped: number;
};

let persistenceCache: PersistenceCache | null = null;
let revisionCounter = 0;
const teamHashCache = new Map<string, string>();

function sameReferences(left: unknown[], right: unknown[]) {
  return left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
}

/** The cached slice, when every value in it is still the same object. */
function reusableSlice(name: string, refs: unknown[]) {
  const previous = persistenceCache?.slices.get(name);
  return previous && sameReferences(previous.refs, refs) ? previous : null;
}

function activeMatchSliceName(id: string) {
  return `active-match.${encodeURIComponent(id)}`;
}

function teamMatchSliceName(hash: string, id: string) {
  return `team-${hash}-match.${encodeURIComponent(id)}`;
}

function listMatches(source: DataRecord): DataRecord[] {
  const value = source.matches;
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is DataRecord =>
    Boolean(item && typeof item === 'object' && !Array.isArray(item)),
  );
}

function listPractices(source: DataRecord): unknown[] {
  return Array.isArray(source.practiceSessions) ? source.practiceSessions : [];
}

/** Match ids name their slice, so they must be unique inside one container. */
function matchIdAt(match: DataRecord, index: number, used: Set<string>) {
  const rawId = typeof match.id === 'string' && match.id ? match.id : `index-${index}`;
  let id = rawId;
  for (let suffix = 2; used.has(id); suffix += 1) id = `${rawId}#${suffix}`;
  used.add(id);
  return id;
}

function metadataForTeams(teams: TeamRecord[]) {
  return teams.map(({ id, name, clubId, teamId, seasonId, updatedAt }) => ({
    id,
    name,
    clubId,
    teamId,
    seasonId,
    updatedAt,
  }));
}

function globalSlice(data: DataRecord, teams: TeamRecord[]) {
  const global: DataRecord = {};
  for (const [key, value] of Object.entries(data)) {
    if (!SNAPSHOT_KEY_SET.has(key) && key !== 'savedTeams') global[key] = value;
  }
  global.savedTeams = metadataForTeams(teams);
  return global;
}

function globalRefs(data: DataRecord, teams: TeamRecord[]) {
  return [
    ...Object.keys(data)
      .filter((key) => !SNAPSHOT_KEY_SET.has(key) && key !== 'savedTeams')
      .sort()
      .map((key) => data[key]),
    JSON.stringify(metadataForTeams(teams)),
  ];
}

function activeCore(data: DataRecord) {
  const core: DataRecord = {};
  for (const key of SNAPSHOT_KEYS) {
    if (key !== 'matches' && key !== 'practiceSessions') core[key] = data[key];
  }
  return core;
}

function teamCore(team: TeamRecord) {
  const core: DataRecord = {};
  for (const [key, value] of Object.entries(team)) {
    if (key !== 'matches' && key !== 'practiceSessions') core[key] = value;
  }
  return core;
}

function practicesSlice(source: DataRecord) {
  return { practiceSessions: listPractices(source) };
}

function coreRefs(core: DataRecord) {
  return Object.keys(core).sort().map((key) => core[key]);
}

function historyRefs(source: DataRecord) {
  return [source.matches, source.practiceSessions];
}

async function teamHash(id: string) {
  const existing = teamHashCache.get(id);
  if (existing) return existing;
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, id);
  teamHashCache.set(id, hash);
  return hash;
}

async function nextRevision() {
  const bytes = await Crypto.getRandomBytesAsync(8);
  revisionCounter += 1;
  const random = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${Date.now().toString(36)}-${revisionCounter.toString(36)}-${random}`;
}

async function putSlice(
  name: string,
  refs: unknown[],
  value: DataRecord,
  revision: string,
  writes: Array<[string, string]>,
  nextCache: Map<string, SliceCache>,
  stats: PersistStats,
) {
  const previous = reusableSlice(name, refs);
  if (previous) {
    stats.slicesSkipped += 1;
    nextCache.set(name, previous);
    return previous.key;
  }
  const key = `${STORAGE_PREFIX}${revision}.${name}`;
  const serializationStartedAt = performanceNow();
  const plaintext = JSON.stringify(value);
  stats.serializationMs += performanceNow() - serializationStartedAt;
  const encryptionStartedAt = performanceNow();
  const encrypted = await encryptLocalData(plaintext, key);
  stats.encryptionMs += performanceNow() - encryptionStartedAt;
  stats.bytesWritten += utf8ByteLength(encrypted);
  stats.slicesWritten += 1;
  writes.push([key, encrypted]);
  nextCache.set(name, { refs, key });
  return key;
}

/** Writes one slice per match, so an edit to one match only rewrites that slice. */
async function putMatchSlices(
  matches: DataRecord[],
  nameFor: (id: string) => string,
  slices: Record<string, string>,
  revision: string,
  writes: Array<[string, string]>,
  nextCache: Map<string, SliceCache>,
  stats: PersistStats,
): Promise<string[]> {
  const ids: string[] = [];
  const used = new Set<string>();
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const id = matchIdAt(match, index, used);
    const name = nameFor(id);
    // Check the cache inline: a save usually touches one match, and an
    // unchanged match should not pay for an async call at all.
    const previous = reusableSlice(name, [match]);
    if (previous) {
      stats.slicesSkipped += 1;
      nextCache.set(name, previous);
      slices[name] = previous.key;
    } else {
      slices[name] = await putSlice(name, [match], match, revision, writes, nextCache, stats);
    }
    ids.push(id);
  }
  return ids;
}

function parseJsonObject(raw: string, label: string): DataRecord {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Saved ${label} is invalid.`);
  }
  return parsed as DataRecord;
}

function installCache(data: DataRecord, manifest: StorageManifest, teams: TeamRecord[]) {
  const slices = new Map<string, SliceCache>();
  const entriesById = new Map(manifest.teams.map((entry) => [entry.id, entry]));
  const save = (name: string, refs: unknown[]) => {
    const key = manifest.slices[name];
    if (key) slices.set(name, { refs, key });
  };
  save('global', globalRefs(data, teams));
  save('active-core', coreRefs(activeCore(data)));
  if (manifest.version === 2) {
    save('active-history', historyRefs(data));
  } else {
    save('active-practices', [data.practiceSessions]);
    listMatches(data).forEach((match, index) => {
      const id = manifest.activeMatchIds?.[index];
      if (id) save(activeMatchSliceName(id), [match]);
    });
  }
  for (const team of teams) {
    const entry = entriesById.get(team.id);
    if (!entry) continue;
    save(`team-${entry.hash}-core`, coreRefs(teamCore(team)));
    if (manifest.version === 2) {
      save(`team-${entry.hash}-history`, historyRefs(team));
    } else {
      save(`team-${entry.hash}-practices`, [team.practiceSessions]);
      listMatches(team).forEach((match, index) => {
        const id = entry.matchIds?.[index];
        if (id) save(teamMatchSliceName(entry.hash, id), [match]);
      });
    }
  }
  persistenceCache = { manifest, slices };
}

function mustGet(values: Map<string, DataRecord>, name: string, label: string): DataRecord {
  const value = values.get(name);
  if (!value) throw new Error(`Saved ${label} is missing.`);
  return value;
}

/** The writer must never store a list that this check would reject. */
function isMatchIdList(value: unknown): value is string[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  for (const id of value) {
    if (typeof id !== 'string' || !id || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

async function readLocalDataSnapshot(): Promise<{
  data: DataRecord;
  storedBytes: number;
} | null> {
  if (Platform.OS === 'web') {
    const raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
    return raw
      ? { data: parseJsonObject(await decryptLocalData(raw), 'team data'), storedBytes: utf8ByteLength(raw) }
      : null;
  }

  const rawManifest = await AsyncStorage.getItem(MANIFEST_STORAGE_KEY);
  if (rawManifest) {
    const manifest = parseJsonObject(
      await decryptLocalData(rawManifest, MANIFEST_STORAGE_KEY),
      'storage index',
    ) as unknown as StorageManifest;
    if (
      (manifest.version !== 2 && manifest.version !== 3) ||
      !manifest.slices ||
      typeof manifest.slices !== 'object' ||
      !Array.isArray(manifest.teams)
    ) {
      throw new Error('Saved storage index is invalid.');
    }

    const teamEntries = manifest.teams;
    const seenTeamIds = new Set<string>();
    for (const entry of teamEntries) {
      if (
        !entry ||
        typeof entry.id !== 'string' ||
        typeof entry.hash !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(entry.hash) ||
        seenTeamIds.has(entry.id)
      ) {
        throw new Error('Saved team index is invalid.');
      }
      seenTeamIds.add(entry.id);
    }

    if (manifest.version === 3) {
      if (!isMatchIdList(manifest.activeMatchIds)) {
        throw new Error('Saved match index is invalid.');
      }
      for (const entry of teamEntries) {
        if (!isMatchIdList(entry.matchIds)) {
          throw new Error('Saved match index is invalid.');
        }
      }
      const activeMatchIds = manifest.activeMatchIds;
      const requiredSliceNames = ['global', 'active-core', 'active-practices'];
      const labels = new Map<string, string>([
        ['global', 'app settings'],
        ['active-core', 'active team'],
        ['active-practices', 'active practice sessions'],
      ]);
      for (const id of activeMatchIds) {
        const name = activeMatchSliceName(id);
        requiredSliceNames.push(name);
        labels.set(name, 'match');
      }
      for (const entry of teamEntries) {
        const coreName = `team-${entry.hash}-core`;
        const practicesName = `team-${entry.hash}-practices`;
        requiredSliceNames.push(coreName, practicesName);
        labels.set(coreName, 'saved team');
        labels.set(practicesName, 'saved team practice sessions');
        for (const id of entry.matchIds ?? []) {
          const name = teamMatchSliceName(entry.hash, id);
          requiredSliceNames.push(name);
          labels.set(name, 'saved team match');
        }
      }
      if (requiredSliceNames.some((name) => typeof manifest.slices[name] !== 'string')) {
        throw new Error('Saved storage index is missing a data section.');
      }
      const sliceKeys = requiredSliceNames.map((name) => manifest.slices[name]);
      const storedSlices = new Map(await AsyncStorage.multiGet(sliceKeys));
      const storedBytes = utf8ByteLength(rawManifest) + [...storedSlices.values()]
        .reduce((sum, value) => sum + (value ? utf8ByteLength(value) : 0), 0);
      const decoded = new Map<string, DataRecord>();
      await Promise.all(requiredSliceNames.map(async (name) => {
        const key = manifest.slices[name];
        const raw = storedSlices.get(key);
        if (!raw) throw new Error(`Saved ${labels.get(name) ?? 'data'} is missing.`);
        decoded.set(
          name,
          parseJsonObject(await decryptLocalData(raw, key), labels.get(name) ?? 'data'),
        );
      }));

      const teams: TeamRecord[] = teamEntries.map((entry) => ({
        ...mustGet(decoded, `team-${entry.hash}-core`, 'saved team'),
        ...mustGet(decoded, `team-${entry.hash}-practices`, 'saved team practice sessions'),
        matches: (entry.matchIds ?? []).map((id) =>
          mustGet(decoded, teamMatchSliceName(entry.hash, id), 'saved team match'),
        ),
        id: entry.id,
      }) as TeamRecord);
      const data = {
        ...mustGet(decoded, 'global', 'app settings'),
        ...mustGet(decoded, 'active-core', 'active team'),
        ...mustGet(decoded, 'active-practices', 'active practice sessions'),
        matches: manifest.activeMatchIds.map((id) => mustGet(decoded, activeMatchSliceName(id), 'match')),
        savedTeams: teams,
      };
      installCache(data, manifest, teams);
      return { data, storedBytes };
    }

    const requiredSliceNames = ['global', 'active-core', 'active-history'];
    for (const entry of teamEntries) {
      requiredSliceNames.push(`team-${entry.hash}-core`, `team-${entry.hash}-history`);
    }
    if (requiredSliceNames.some((name) => typeof manifest.slices[name] !== 'string')) {
      throw new Error('Saved storage index is missing a data section.');
    }
    const sliceKeys = requiredSliceNames.map((name) => manifest.slices[name]);
    const storedSlices = new Map(await AsyncStorage.multiGet(sliceKeys));
    const storedBytes = utf8ByteLength(rawManifest) + [...storedSlices.values()]
      .reduce((sum, value) => sum + (value ? utf8ByteLength(value) : 0), 0);
    const readSlice = async (name: string, label: string) => {
      const raw = storedSlices.get(manifest.slices[name]);
      if (!raw) throw new Error(`Saved ${label} is missing.`);
      return parseJsonObject(await decryptLocalData(raw, manifest.slices[name]), label);
    };

    // Slices are independent storage keys, so decrypt them together instead of
    // waiting for one slice before starting the next.
    const [global, activeCoreData, activeHistory, ...teamSlices] = await Promise.all([
      readSlice('global', 'app settings'),
      readSlice('active-core', 'active team'),
      readSlice('active-history', 'active match history'),
      ...teamEntries.flatMap((entry) => [
        readSlice(`team-${entry.hash}-core`, 'saved team'),
        readSlice(`team-${entry.hash}-history`, 'saved team history'),
      ]),
    ]);
    const teams: TeamRecord[] = teamEntries.map((entry, index) => ({
      ...teamSlices[index * 2],
      ...teamSlices[index * 2 + 1],
      id: entry.id,
    }) as TeamRecord);

    const data = {
      ...global,
      ...activeCoreData,
      ...activeHistory,
      savedTeams: teams,
    };
    installCache(data, manifest, teams);
    return { data, storedBytes };
  }

  const legacyRaw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  if (!legacyRaw) return null;
  return {
    data: parseJsonObject(await decryptLocalData(legacyRaw), 'team data'),
    storedBytes: utf8ByteLength(legacyRaw),
  };
}

export async function loadLocalDataSnapshot(): Promise<DataRecord | null> {
  const startedAt = performanceNow();
  try {
    const result = await readLocalDataSnapshot();
    recordStartupMeasurement(
      result?.data ?? null,
      performanceNow() - startedAt,
      result?.storedBytes ?? 0,
    );
    return result?.data ?? null;
  } catch (error) {
    recordStartupFailure();
    throw error;
  }
}

async function writeLocalDataSnapshot(data: DataRecord, stats: PersistStats) {
  if (Platform.OS === 'web') {
    const serializationStartedAt = performanceNow();
    const plaintext = JSON.stringify(data);
    stats.serializationMs = performanceNow() - serializationStartedAt;
    const encryptionStartedAt = performanceNow();
    const encrypted = await encryptLocalData(plaintext);
    stats.encryptionMs = performanceNow() - encryptionStartedAt;
    stats.bytesWritten = utf8ByteLength(encrypted);
    stats.slicesWritten = 1;
    const storageWriteStartedAt = performanceNow();
    await AsyncStorage.setItem(LEGACY_STORAGE_KEY, encrypted);
    stats.storageWriteMs = performanceNow() - storageWriteStartedAt;
    return;
  }

  // A repeated team id would make the saved index ambiguous and unreadable,
  // so keep the first team only.
  const seenTeamIds = new Set<string>();
  const teams = Array.isArray(data.savedTeams)
    ? data.savedTeams.filter((team): team is TeamRecord => {
        if (!team || typeof team !== 'object') return false;
        const id = (team as TeamRecord).id;
        if (typeof id !== 'string' || seenTeamIds.has(id)) return false;
        seenTeamIds.add(id);
        return true;
      })
    : [];
  const revision = await nextRevision();
  const writes: Array<[string, string]> = [];
  const nextCache = new Map<string, SliceCache>();
  const slices: Record<string, string> = {};

  slices.global = await putSlice(
    'global',
    globalRefs(data, teams),
    globalSlice(data, teams),
    revision,
    writes,
    nextCache,
    stats,
  );
  slices['active-core'] = await putSlice(
    'active-core',
    coreRefs(activeCore(data)),
    activeCore(data),
    revision,
    writes,
    nextCache,
    stats,
  );
  slices['active-practices'] = await putSlice(
    'active-practices',
    [data.practiceSessions],
    practicesSlice(data),
    revision,
    writes,
    nextCache,
    stats,
  );
  const activeMatchIds = await putMatchSlices(
    listMatches(data),
    activeMatchSliceName,
    slices,
    revision,
    writes,
    nextCache,
    stats,
  );

  const manifestTeams: TeamManifestEntry[] = [];
  for (const team of teams) {
    const hash = await teamHash(team.id);
    slices[`team-${hash}-core`] = await putSlice(
      `team-${hash}-core`,
      coreRefs(teamCore(team)),
      teamCore(team),
      revision,
      writes,
      nextCache,
      stats,
    );
    slices[`team-${hash}-practices`] = await putSlice(
      `team-${hash}-practices`,
      [team.practiceSessions],
      practicesSlice(team),
      revision,
      writes,
      nextCache,
      stats,
    );
    const matchIds = await putMatchSlices(
      listMatches(team),
      (id) => teamMatchSliceName(hash, id),
      slices,
      revision,
      writes,
      nextCache,
      stats,
    );
    manifestTeams.push({ id: team.id, hash, matchIds });
  }

  const previousManifest = persistenceCache?.manifest;
  const manifest: StorageManifest = { version: 3, slices, teams: manifestTeams, activeMatchIds };
  const manifestSerializationStartedAt = performanceNow();
  const manifestJson = JSON.stringify(manifest);
  stats.serializationMs += performanceNow() - manifestSerializationStartedAt;
  if (
    writes.length === 0 &&
    previousManifest &&
    manifestJson === JSON.stringify(previousManifest)
  ) {
    persistenceCache = { manifest: previousManifest, slices: nextCache };
    return;
  }
  const manifestEncryptionStartedAt = performanceNow();
  const encryptedManifest = await encryptLocalData(manifestJson, MANIFEST_STORAGE_KEY);
  stats.encryptionMs += performanceNow() - manifestEncryptionStartedAt;
  stats.bytesWritten += utf8ByteLength(encryptedManifest);
  const storageWriteStartedAt = performanceNow();
  if (writes.length) await AsyncStorage.multiSet(writes);
  await AsyncStorage.setItem(MANIFEST_STORAGE_KEY, encryptedManifest);
  persistenceCache = { manifest, slices: nextCache };

  const retainedKeys = new Set(Object.values(slices));
  const obsoleteKeys = previousManifest
    ? [...new Set(Object.values(previousManifest.slices))].filter((key) => !retainedKeys.has(key))
    : [];
  if (obsoleteKeys.length) {
    try {
      await AsyncStorage.multiRemove(obsoleteKeys);
    } catch {
      // The current manifest already points to a complete committed snapshot.
    }
  }
  try {
    await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Legacy cleanup is safe to retry; the current manifest is already committed.
  }
  stats.storageWriteMs = performanceNow() - storageWriteStartedAt;
}

export async function persistLocalDataSnapshot(data: DataRecord) {
  const startedAt = performanceNow();
  const stats: PersistStats = {
    bytesWritten: 0,
    serializationMs: 0,
    encryptionMs: 0,
    storageWriteMs: 0,
    slicesWritten: 0,
    slicesSkipped: 0,
  };
  try {
    await writeLocalDataSnapshot(data, stats);
    recordPersistenceMeasurement({
      durationMs: performanceNow() - startedAt,
      bytesWritten: stats.bytesWritten,
      serializationMs: stats.serializationMs,
      encryptionMs: stats.encryptionMs,
      storageWriteMs: stats.storageWriteMs,
      slicesWritten: stats.slicesWritten,
      slicesSkipped: stats.slicesSkipped,
    });
  } catch (error) {
    recordPersistenceFailure();
    throw error;
  }
}
