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
  // Revision tokens for the core and practices slices. Version 4 stores only
  // these short tokens instead of full slice names and keys.
  core: string;
  practices: string;
  matchIds: string[];
  matchRevisions: string[];
};
type StorageManifest = {
  // 2 = whole match history in one slice, 3 = one slice per match with a
  // full name-to-key map, 4 = one slice per match with short revision tokens.
  version: 4;
  global: string;
  activeCore: string;
  activePractices: string;
  activeMatchIds: string[];
  activeMatchRevisions: string[];
  teams: TeamManifestEntry[];
};
type LegacyTeamManifestEntry = {
  id: string;
  hash: string;
  matchIds?: string[];
};
type LegacyManifest = {
  version: 2 | 3;
  slices: Record<string, string>;
  teams: LegacyTeamManifestEntry[];
  activeMatchIds?: string[];
};
type SliceCache = {
  refs: unknown[];
  key: string;
  revision: string;
};
type PersistenceCache = {
  manifest: StorageManifest | null;
  slices: Map<string, SliceCache>;
  legacyKeys?: string[];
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

/**
 * On a device, saved text is an ASCII encrypted envelope, so its length is its
 * byte count. Avoid the full text copy that UTF-8 byte counting needs.
 */
function storedTextBytes(value: string): number {
  return Platform.OS === 'web' ? utf8ByteLength(value) : value.length;
}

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

function sliceKey(name: string, revision: string) {
  return `${STORAGE_PREFIX}${revision}.${name}`;
}

type SliceInfo = { name: string; key: string; revision: string };

function sliceLabel(name: string) {
  if (name === 'global') return 'app settings';
  if (name === 'active-core') return 'active team';
  if (name === 'active-practices') return 'active practice sessions';
  if (name.startsWith('active-match.')) return 'match';
  if (name.includes('-match.')) return 'saved team match';
  if (name.endsWith('-core')) return 'saved team';
  if (name.endsWith('-practices')) return 'saved team practice sessions';
  return 'data';
}

/** Every slice name, storage key and revision named by a version 4 manifest. */
function manifestSliceInfo(manifest: StorageManifest) {
  const info: SliceInfo[] = [];
  const add = (name: string, revision: string) => {
    info.push({ name, key: sliceKey(name, revision), revision });
  };
  add('global', manifest.global);
  add('active-core', manifest.activeCore);
  add('active-practices', manifest.activePractices);
  manifest.activeMatchIds.forEach((id, index) => {
    add(activeMatchSliceName(id), manifest.activeMatchRevisions[index]);
  });
  for (const entry of manifest.teams) {
    add(`team-${entry.hash}-core`, entry.core);
    add(`team-${entry.hash}-practices`, entry.practices);
    entry.matchIds.forEach((id, index) => {
      add(teamMatchSliceName(entry.hash, id), entry.matchRevisions[index]);
    });
  }
  return info;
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
  nextSliceRevision: () => Promise<string>,
  writes: Array<[string, string]>,
  nextCache: Map<string, SliceCache>,
  stats: PersistStats,
): Promise<SliceCache> {
  const previous = reusableSlice(name, refs);
  if (previous) {
    stats.slicesSkipped += 1;
    nextCache.set(name, previous);
    return previous;
  }
  const revision = await nextSliceRevision();
  const key = sliceKey(name, revision);
  const serializationStartedAt = performanceNow();
  const plaintext = JSON.stringify(value);
  stats.serializationMs += performanceNow() - serializationStartedAt;
  const encryptionStartedAt = performanceNow();
  const encrypted = await encryptLocalData(plaintext, key);
  stats.encryptionMs += performanceNow() - encryptionStartedAt;
  stats.bytesWritten += storedTextBytes(encrypted);
  stats.slicesWritten += 1;
  writes.push([key, encrypted]);
  const entry: SliceCache = { refs, key, revision };
  nextCache.set(name, entry);
  return entry;
}

/** Writes one slice per match, so an edit to one match only rewrites that slice. */
async function putMatchSlices(
  matches: DataRecord[],
  nameFor: (id: string) => string,
  nextSliceRevision: () => Promise<string>,
  writes: Array<[string, string]>,
  nextCache: Map<string, SliceCache>,
  stats: PersistStats,
): Promise<{ ids: string[]; entries: SliceCache[] }> {
  const ids: string[] = [];
  const entries: SliceCache[] = [];
  const used = new Set<string>();
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const id = matchIdAt(match, index, used);
    const name = nameFor(id);
    // Check the cache inline: a save usually touches one match, and an
    // unchanged match should not pay for an async call at all.
    const previous = reusableSlice(name, [match]);
    let entry: SliceCache;
    if (previous) {
      stats.slicesSkipped += 1;
      nextCache.set(name, previous);
      entry = previous;
    } else {
      entry = await putSlice(name, [match], match, nextSliceRevision, writes, nextCache, stats);
    }
    ids.push(id);
    entries.push(entry);
  }
  return { ids, entries };
}

function parseJsonObject(raw: string, label: string): DataRecord {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Saved ${label} is invalid.`);
  }
  return parsed as DataRecord;
}

function installCache(
  data: DataRecord,
  manifest: StorageManifest,
  teams: TeamRecord[],
  info = new Map(manifestSliceInfo(manifest).map((entry) => [entry.name, entry])),
) {
  const slices = new Map<string, SliceCache>();
  const save = (name: string, refs: unknown[]) => {
    const entry = info.get(name);
    if (entry) slices.set(name, { refs, key: entry.key, revision: entry.revision });
  };
  save('global', globalRefs(data, teams));
  save('active-core', coreRefs(activeCore(data)));
  save('active-practices', [data.practiceSessions]);
  listMatches(data).forEach((match, index) => {
    const id = manifest.activeMatchIds[index];
    if (id) save(activeMatchSliceName(id), [match]);
  });
  for (const team of teams) {
    const entry = manifest.teams.find((item) => item.id === team.id);
    if (!entry) continue;
    save(`team-${entry.hash}-core`, coreRefs(teamCore(team)));
    save(`team-${entry.hash}-practices`, [team.practiceSessions]);
    listMatches(team).forEach((match, index) => {
      const id = entry.matchIds[index];
      if (id) save(teamMatchSliceName(entry.hash, id), [match]);
    });
  }
  persistenceCache = { manifest, slices };
}

/**
 * Older indexes keep full storage keys. The next save writes the compact
 * version 4 index and removes these old keys.
 */
function installLegacyCache(legacySlices: Record<string, string>) {
  persistenceCache = {
    manifest: null,
    slices: new Map(),
    legacyKeys: [...new Set(Object.values(legacySlices))],
  };
}

function revisionFromKey(name: string, key: string) {
  const suffix = `.${name}`;
  if (!key.startsWith(STORAGE_PREFIX) || !key.endsWith(suffix)) return null;
  const revision = key.slice(STORAGE_PREFIX.length, key.length - suffix.length);
  return revision ? revision : null;
}

/** Reads a version 3 index into the compact version 4 shape, or returns null. */
function upgradeLegacyManifest(manifest: LegacyManifest): StorageManifest | null {
  if (manifest.version !== 3) return null;
  const revisionOf = (name: string) => {
    const key = manifest.slices[name];
    return typeof key === 'string' ? revisionFromKey(name, key) : null;
  };
  const globalRevision = revisionOf('global');
  const activeCoreRevision = revisionOf('active-core');
  const activePracticesRevision = revisionOf('active-practices');
  if (!globalRevision || !activeCoreRevision || !activePracticesRevision) return null;
  const activeMatchIds = manifest.activeMatchIds ?? [];
  const activeMatchRevisions = activeMatchIds.map((id) => revisionOf(activeMatchSliceName(id)));
  if (activeMatchRevisions.some((revision) => !revision)) return null;
  const teams: TeamManifestEntry[] = [];
  for (const entry of manifest.teams) {
    const core = revisionOf(`team-${entry.hash}-core`);
    const practices = revisionOf(`team-${entry.hash}-practices`);
    const matchIds = entry.matchIds ?? [];
    const matchRevisions = matchIds.map((id) => revisionOf(teamMatchSliceName(entry.hash, id)));
    if (!core || !practices || matchRevisions.some((revision) => !revision)) return null;
    teams.push({
      id: entry.id,
      hash: entry.hash,
      core,
      practices,
      matchIds: [...matchIds],
      matchRevisions: matchRevisions as string[],
    });
  }
  return {
    version: 4,
    global: globalRevision,
    activeCore: activeCoreRevision,
    activePractices: activePracticesRevision,
    activeMatchIds: [...activeMatchIds],
    activeMatchRevisions: activeMatchRevisions as string[],
    teams,
  };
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

function isRevisionList(value: unknown, length: number): value is string[] {
  return Array.isArray(value) && value.length === length &&
    value.every((item) => typeof item === 'string' && item.length > 0);
}

function validateStorageManifestV4(record: DataRecord): StorageManifest {
  const activeMatchIds = record.activeMatchIds;
  const activeMatchRevisions = record.activeMatchRevisions;
  if (
    typeof record.global !== 'string' || !record.global ||
    typeof record.activeCore !== 'string' || !record.activeCore ||
    typeof record.activePractices !== 'string' || !record.activePractices ||
    !isMatchIdList(activeMatchIds) ||
    !isRevisionList(activeMatchRevisions, activeMatchIds.length) ||
    !Array.isArray(record.teams)
  ) {
    throw new Error('Saved storage index is invalid.');
  }
  const seenTeamIds = new Set<string>();
  const teams: TeamManifestEntry[] = [];
  for (const item of record.teams) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Saved team index is invalid.');
    }
    const entry = item as DataRecord;
    const matchIds = entry.matchIds;
    const matchRevisions = entry.matchRevisions;
    if (
      typeof entry.id !== 'string' || !entry.id ||
      typeof entry.hash !== 'string' || !/^[a-f0-9]{64}$/i.test(entry.hash) ||
      seenTeamIds.has(entry.id) ||
      typeof entry.core !== 'string' || !entry.core ||
      typeof entry.practices !== 'string' || !entry.practices ||
      !isMatchIdList(matchIds) ||
      !isRevisionList(matchRevisions, matchIds.length)
    ) {
      throw new Error('Saved team index is invalid.');
    }
    seenTeamIds.add(entry.id);
    teams.push({
      id: entry.id,
      hash: entry.hash,
      core: entry.core,
      practices: entry.practices,
      matchIds,
      matchRevisions,
    });
  }
  return {
    version: 4,
    global: record.global,
    activeCore: record.activeCore,
    activePractices: record.activePractices,
    activeMatchIds,
    activeMatchRevisions,
    teams,
  };
}

async function readLocalDataSnapshot(): Promise<{
  data: DataRecord;
  storedBytes: number;
} | null> {
  if (Platform.OS === 'web') {
    const raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
    return raw
      ? { data: parseJsonObject(await decryptLocalData(raw), 'team data'), storedBytes: storedTextBytes(raw) }
      : null;
  }

  const rawManifest = await AsyncStorage.getItem(MANIFEST_STORAGE_KEY);
  if (rawManifest) {
    const parsedManifest = parseJsonObject(
      await decryptLocalData(rawManifest, MANIFEST_STORAGE_KEY),
      'storage index',
    );

    if (parsedManifest.version === 4) {
      const manifest = validateStorageManifestV4(parsedManifest);
      const sliceInfos = manifestSliceInfo(manifest);
      const sliceInfo = new Map(sliceInfos.map((entry) => [entry.name, entry]));
      const sliceKeys = sliceInfos.map((entry) => entry.key);
      const storedSlices = new Map(await AsyncStorage.multiGet(sliceKeys));
      const storedBytes = storedTextBytes(rawManifest) + [...storedSlices.values()]
        .reduce((sum, value) => sum + (value ? storedTextBytes(value) : 0), 0);
      const decoded = new Map<string, DataRecord>();
      await Promise.all(sliceInfos.map(async ({ name, key }) => {
        const raw = storedSlices.get(key);
        const label = sliceLabel(name);
        if (!raw) throw new Error(`Saved ${label} is missing.`);
        decoded.set(name, parseJsonObject(await decryptLocalData(raw, key), label));
      }));
      const teams: TeamRecord[] = manifest.teams.map((entry) => ({
        ...mustGet(decoded, `team-${entry.hash}-core`, 'saved team'),
        ...mustGet(decoded, `team-${entry.hash}-practices`, 'saved team practice sessions'),
        matches: entry.matchIds.map((id) =>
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
      installCache(data, manifest, teams, sliceInfo);
      return { data, storedBytes };
    }

    const manifest = parsedManifest as unknown as LegacyManifest;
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
      const storedBytes = storedTextBytes(rawManifest) + [...storedSlices.values()]
        .reduce((sum, value) => sum + (value ? storedTextBytes(value) : 0), 0);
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
      const upgraded = upgradeLegacyManifest(manifest);
      if (upgraded) installCache(data, upgraded, teams);
      else installLegacyCache(manifest.slices);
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
    const storedBytes = storedTextBytes(rawManifest) + [...storedSlices.values()]
      .reduce((sum, value) => sum + (value ? storedTextBytes(value) : 0), 0);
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
    installLegacyCache(manifest.slices);
    return { data, storedBytes };
  }

  const legacyRaw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  if (!legacyRaw) return null;
  return {
    data: parseJsonObject(await decryptLocalData(legacyRaw), 'team data'),
    storedBytes: storedTextBytes(legacyRaw),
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

/** Old slice keys made obsolete by a change from the previous manifest. */
function obsoleteManifestKeys(previous: StorageManifest, next: StorageManifest) {
  const obsolete: string[] = [];
  const add = (name: string, revision: string) => obsolete.push(sliceKey(name, revision));
  if (previous.global !== next.global) add('global', previous.global);
  if (previous.activeCore !== next.activeCore) add('active-core', previous.activeCore);
  if (previous.activePractices !== next.activePractices) add('active-practices', previous.activePractices);
  const activeRevisions = new Map<string, string>();
  next.activeMatchIds.forEach((id, index) => {
    activeRevisions.set(id, next.activeMatchRevisions[index]);
  });
  previous.activeMatchIds.forEach((id, index) => {
    const revision = previous.activeMatchRevisions[index];
    if (activeRevisions.get(id) !== revision) add(activeMatchSliceName(id), revision);
  });
  const nextTeams = new Map(next.teams.map((team) => [team.id, team]));
  for (const team of previous.teams) {
    const nextTeam = nextTeams.get(team.id);
    if (!nextTeam || nextTeam.hash !== team.hash) {
      add(`team-${team.hash}-core`, team.core);
      add(`team-${team.hash}-practices`, team.practices);
      team.matchIds.forEach((id, index) => {
        add(teamMatchSliceName(team.hash, id), team.matchRevisions[index]);
      });
      continue;
    }
    if (nextTeam.core !== team.core) add(`team-${team.hash}-core`, team.core);
    if (nextTeam.practices !== team.practices) add(`team-${team.hash}-practices`, team.practices);
    const matchRevisions = new Map<string, string>();
    nextTeam.matchIds.forEach((id, index) => {
      matchRevisions.set(id, nextTeam.matchRevisions[index]);
    });
    team.matchIds.forEach((id, index) => {
      const revision = team.matchRevisions[index];
      if (matchRevisions.get(id) !== revision) {
        add(teamMatchSliceName(team.hash, id), revision);
      }
    });
  }
  return obsolete;
}

function sameStringList(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function sameManifest(left: StorageManifest, right: StorageManifest) {
  return left.global === right.global &&
    left.activeCore === right.activeCore &&
    left.activePractices === right.activePractices &&
    sameStringList(left.activeMatchIds, right.activeMatchIds) &&
    sameStringList(left.activeMatchRevisions, right.activeMatchRevisions) &&
    left.teams.length === right.teams.length &&
    left.teams.every((team, index) => {
      const other = right.teams[index];
      return team.id === other.id &&
        team.hash === other.hash &&
        team.core === other.core &&
        team.practices === other.practices &&
        sameStringList(team.matchIds, other.matchIds) &&
        sameStringList(team.matchRevisions, other.matchRevisions);
    });
}

async function writeLocalDataSnapshot(data: DataRecord, stats: PersistStats) {
  if (Platform.OS === 'web') {
    const serializationStartedAt = performanceNow();
    const plaintext = JSON.stringify(data);
    stats.serializationMs = performanceNow() - serializationStartedAt;
    const encryptionStartedAt = performanceNow();
    const encrypted = await encryptLocalData(plaintext);
    stats.encryptionMs = performanceNow() - encryptionStartedAt;
    stats.bytesWritten = storedTextBytes(encrypted);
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
  let revisionPromise: Promise<string> | null = null;
  const getRevision = () => (revisionPromise ??= nextRevision());
  const writes: Array<[string, string]> = [];
  const nextCache = new Map<string, SliceCache>();

  const globalEntry = await putSlice(
    'global',
    globalRefs(data, teams),
    globalSlice(data, teams),
    getRevision,
    writes,
    nextCache,
    stats,
  );
  const activeCoreEntry = await putSlice(
    'active-core',
    coreRefs(activeCore(data)),
    activeCore(data),
    getRevision,
    writes,
    nextCache,
    stats,
  );
  const activePracticesEntry = await putSlice(
    'active-practices',
    [data.practiceSessions],
    practicesSlice(data),
    getRevision,
    writes,
    nextCache,
    stats,
  );
  const activeMatches = await putMatchSlices(
    listMatches(data),
    activeMatchSliceName,
    getRevision,
    writes,
    nextCache,
    stats,
  );

  const manifestTeams: TeamManifestEntry[] = [];
  for (const team of teams) {
    const hash = await teamHash(team.id);
    const coreEntry = await putSlice(
      `team-${hash}-core`,
      coreRefs(teamCore(team)),
      teamCore(team),
      getRevision,
      writes,
      nextCache,
      stats,
    );
    const practicesEntry = await putSlice(
      `team-${hash}-practices`,
      [team.practiceSessions],
      practicesSlice(team),
      getRevision,
      writes,
      nextCache,
      stats,
    );
    const matchEntries = await putMatchSlices(
      listMatches(team),
      (id) => teamMatchSliceName(hash, id),
      getRevision,
      writes,
      nextCache,
      stats,
    );
    manifestTeams.push({
      id: team.id,
      hash,
      core: coreEntry.revision,
      practices: practicesEntry.revision,
      matchIds: matchEntries.ids,
      matchRevisions: matchEntries.entries.map((entry) => entry.revision),
    });
  }

  const previousManifest = persistenceCache?.manifest ?? null;
  const previousLegacyKeys = persistenceCache?.legacyKeys ?? [];
  const manifest: StorageManifest = {
    version: 4,
    global: globalEntry.revision,
    activeCore: activeCoreEntry.revision,
    activePractices: activePracticesEntry.revision,
    activeMatchIds: activeMatches.ids,
    activeMatchRevisions: activeMatches.entries.map((entry) => entry.revision),
    teams: manifestTeams,
  };
  if (writes.length === 0 && previousManifest && sameManifest(manifest, previousManifest)) {
    persistenceCache = { manifest: previousManifest, slices: nextCache };
    return;
  }
  const manifestSerializationStartedAt = performanceNow();
  const manifestJson = JSON.stringify(manifest);
  stats.serializationMs += performanceNow() - manifestSerializationStartedAt;
  const manifestEncryptionStartedAt = performanceNow();
  const encryptedManifest = await encryptLocalData(manifestJson, MANIFEST_STORAGE_KEY);
  stats.encryptionMs += performanceNow() - manifestEncryptionStartedAt;
  stats.bytesWritten += storedTextBytes(encryptedManifest);
  const storageWriteStartedAt = performanceNow();
  if (writes.length) await AsyncStorage.multiSet(writes);
  await AsyncStorage.setItem(MANIFEST_STORAGE_KEY, encryptedManifest);
  persistenceCache = { manifest, slices: nextCache };

  const obsoleteKeys = [...new Set([
    ...previousLegacyKeys,
    ...(previousManifest ? obsoleteManifestKeys(previousManifest, manifest) : []),
  ])];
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
