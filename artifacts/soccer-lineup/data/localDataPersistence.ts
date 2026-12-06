import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { decryptLocalData, encryptLocalData } from './localDataEncryption';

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
type StorageManifest = {
  version: 2;
  slices: Record<string, string>;
  teams: Array<{ id: string; hash: string }>;
};
type SliceCache = {
  refs: unknown[];
  key: string;
};
type PersistenceCache = {
  manifest: StorageManifest;
  slices: Map<string, SliceCache>;
};

let persistenceCache: PersistenceCache | null = null;
let revisionCounter = 0;
const teamHashCache = new Map<string, string>();

function sameReferences(left: unknown[], right: unknown[]) {
  return left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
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

function historySlice(source: DataRecord) {
  return {
    matches: Array.isArray(source.matches) ? source.matches : [],
    practiceSessions: Array.isArray(source.practiceSessions) ? source.practiceSessions : [],
  };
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
) {
  const previous = persistenceCache?.slices.get(name);
  if (previous && sameReferences(previous.refs, refs)) {
    nextCache.set(name, previous);
    return previous.key;
  }
  const key = `${STORAGE_PREFIX}${revision}.${name}`;
  writes.push([key, await encryptLocalData(JSON.stringify(value), key)]);
  nextCache.set(name, { refs, key });
  return key;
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
  const hashesById = new Map(manifest.teams.map(({ id, hash }) => [id, hash]));
  const save = (name: string, refs: unknown[]) => {
    const key = manifest.slices[name];
    if (key) slices.set(name, { refs, key });
  };
  save('global', globalRefs(data, teams));
  save('active-core', coreRefs(activeCore(data)));
  save('active-history', historyRefs(data));
  for (const team of teams) {
    const hash = hashesById.get(team.id);
    if (!hash) continue;
    save(`team-${hash}-core`, coreRefs(teamCore(team)));
    save(`team-${hash}-history`, historyRefs(team));
  }
  persistenceCache = { manifest, slices };
}

export async function loadLocalDataSnapshot(): Promise<DataRecord | null> {
  if (Platform.OS === 'web') {
    const raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
    return raw ? parseJsonObject(await decryptLocalData(raw), 'team data') : null;
  }

  const rawManifest = await AsyncStorage.getItem(MANIFEST_STORAGE_KEY);
  if (rawManifest) {
    const manifest = parseJsonObject(
      await decryptLocalData(rawManifest, MANIFEST_STORAGE_KEY),
      'storage index',
    ) as unknown as StorageManifest;
    if (
      manifest.version !== 2 ||
      !manifest.slices ||
      typeof manifest.slices !== 'object' ||
      !Array.isArray(manifest.teams) ||
      manifest.teams.length > 5000
    ) {
      throw new Error('Saved storage index is invalid.');
    }

    const teamEntries = manifest.teams;
    const seenTeamIds = new Set<string>();
    for (const entry of teamEntries) {
      if (
        !entry ||
        typeof entry.id !== 'string' ||
        entry.id.length > 500 ||
        typeof entry.hash !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(entry.hash) ||
        seenTeamIds.has(entry.id)
      ) {
        throw new Error('Saved team index is invalid.');
      }
      seenTeamIds.add(entry.id);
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
    const readSlice = async (name: string, label: string) => {
      const raw = storedSlices.get(manifest.slices[name]);
      if (!raw) throw new Error(`Saved ${label} is missing.`);
      return parseJsonObject(await decryptLocalData(raw, manifest.slices[name]), label);
    };

    const global = await readSlice('global', 'app settings');
    const activeCoreData = await readSlice('active-core', 'active team');
    const activeHistory = await readSlice('active-history', 'active match history');
    const teams: TeamRecord[] = [];
    for (const entry of teamEntries) {
      const core = await readSlice(`team-${entry.hash}-core`, 'saved team');
      const history = await readSlice(`team-${entry.hash}-history`, 'saved team history');
      teams.push({ ...core, ...history, id: entry.id } as TeamRecord);
    }

    const data = {
      ...global,
      ...activeCoreData,
      ...activeHistory,
      savedTeams: teams,
    };
    installCache(data, manifest, teams);
    return data;
  }

  const legacyRaw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  if (!legacyRaw) return null;
  return parseJsonObject(await decryptLocalData(legacyRaw), 'team data');
}

export async function persistLocalDataSnapshot(data: DataRecord) {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(
      LEGACY_STORAGE_KEY,
      await encryptLocalData(JSON.stringify(data)),
    );
    return;
  }

  const teams = Array.isArray(data.savedTeams)
    ? data.savedTeams.filter((team): team is TeamRecord =>
        Boolean(team && typeof team === 'object' && typeof (team as TeamRecord).id === 'string'),
      )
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
  );
  slices['active-core'] = await putSlice(
    'active-core',
    coreRefs(activeCore(data)),
    activeCore(data),
    revision,
    writes,
    nextCache,
  );
  slices['active-history'] = await putSlice(
    'active-history',
    historyRefs(data),
    historySlice(data),
    revision,
    writes,
    nextCache,
  );

  const manifestTeams: StorageManifest['teams'] = [];
  for (const team of teams) {
    const hash = await teamHash(team.id);
    manifestTeams.push({ id: team.id, hash });
    slices[`team-${hash}-core`] = await putSlice(
      `team-${hash}-core`,
      coreRefs(teamCore(team)),
      teamCore(team),
      revision,
      writes,
      nextCache,
    );
    slices[`team-${hash}-history`] = await putSlice(
      `team-${hash}-history`,
      historyRefs(team),
      historySlice(team),
      revision,
      writes,
      nextCache,
    );
  }

  const previousManifest = persistenceCache?.manifest;
  const manifest: StorageManifest = { version: 2, slices, teams: manifestTeams };
  if (writes.length) await AsyncStorage.multiSet(writes);
  await AsyncStorage.setItem(
    MANIFEST_STORAGE_KEY,
    await encryptLocalData(JSON.stringify(manifest), MANIFEST_STORAGE_KEY),
  );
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
    // Legacy cleanup is safe to retry; the v2 manifest is already committed.
  }
}
