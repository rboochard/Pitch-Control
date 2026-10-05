import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  EMPTY_RATINGS,
  FORMATIONS,
  RATING_ATTRIBUTES,
  createPlayer,
  type AttributeKey,
  type Formation,
  type Player,
  type PositionCode,
  type PlayerRatings,
} from '@/data/squad';

const STORAGE_KEY = 'soccer-lineup.local-data.v1';
interface SquadSnapshot {
  players: Player[];
  formationId: string;
  assignments: Record<string, string | null>;
  keeperAtTop: boolean;
}
interface SavedTeam extends SquadSnapshot {
  id: string;
  name: string;
  updatedAt: string;
}
interface SquadData extends SquadSnapshot {
  savedTeams: SavedTeam[];
  activeTeamId: string | null;
  darkMode: boolean;
}
interface SquadContextValue extends SquadData {
  ready: boolean;
  storageError: string | null;
  formation: Formation;
  addPlayer: (player: Player) => void;
  addPlayers: (players: Player[]) => void;
  updatePlayer: (player: Player) => void;
  deletePlayer: (playerId: string) => void;
  replaceRoster: (players: Player[]) => void;
  setFormation: (formationId: string) => void;
  assignPlayer: (slotId: string, playerId: string | null) => void;
  setAssignments: (assignments: Record<string, string | null>) => void;
  setKeeperAtTop: (keeperAtTop: boolean) => void;
  setDarkMode: (darkMode: boolean) => void;
  saveTeam: (name: string) => string | null;
  loadTeam: (teamId: string) => void;
  deleteTeam: (teamId: string) => void;
}
const INITIAL_DATA: SquadData = {
  players: [],
  formationId: '4-3-3',
  assignments: {},
  keeperAtTop: false,
  savedTeams: [],
  activeTeamId: null,
  darkMode: false,
};
const SquadContext = createContext<SquadContextValue | null>(null);

function isPositionCode(value: unknown): value is PositionCode {
  return (
    typeof value === 'string' &&
    ['GK', 'LB', 'CB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'].includes(value)
  );
}

function normalizePlayer(value: unknown): Player | null {
  if (!value || typeof value !== 'object') return false;
  const player = value as Partial<Player>;
  if (
    typeof player.id !== 'string' ||
    typeof player.firstName !== 'string' ||
    typeof player.lastName !== 'string' ||
    typeof player.nickname !== 'string' ||
    typeof player.jerseyNumber !== 'string' ||
    typeof player.goalkeeper !== 'boolean' ||
    !Array.isArray(player.preferredPositions) ||
    !player.preferredPositions.every(isPositionCode) ||
    !Array.isArray(player.coachPositions) ||
    !player.coachPositions.every(isPositionCode) ||
    !player.ratings ||
    typeof player.ratings !== 'object'
  ) {
    return null;
  }

  const storedRatings = player.ratings as Partial<Record<AttributeKey, unknown>>;
  const ratings: PlayerRatings = { ...EMPTY_RATINGS };
  for (const { key } of Object.values(RATING_ATTRIBUTES).flat()) {
    const score = storedRatings[key];
    ratings[key] =
      typeof score === 'number' && Number.isInteger(score) && score >= 1 && score <= 99
        ? score
        : null;
  }
  return {
    id: player.id,
    firstName: player.firstName,
    lastName: player.lastName,
    nickname: player.nickname,
    jerseyNumber: player.jerseyNumber,
    goalkeeper: player.goalkeeper,
    preferredPositions: [...player.preferredPositions],
    coachPositions: [...player.coachPositions],
    ratings,
  };
}

function normalizeSnapshot(value: unknown): SquadSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<SquadSnapshot>;
  const players = Array.isArray(record.players)
    ? record.players.map(normalizePlayer).filter((player): player is Player => player !== null)
    : [];
  const formationId = FORMATIONS.some((item) => item.id === record.formationId)
    ? record.formationId!
    : INITIAL_DATA.formationId;
  const formation = FORMATIONS.find((item) => item.id === formationId)!;
  const playerIds = new Set(players.map((player) => player.id));
  const usedPlayerIds = new Set<string>();
  const allowedSlots = new Set(
    formation.rows.flatMap((row) => row.slots.map((slot) => slot.id)),
  );
  const rawAssignments =
    record.assignments && typeof record.assignments === 'object'
      ? record.assignments
      : {};
  const assignments: Record<string, string | null> = {};
  for (const [slotId, playerId] of Object.entries(rawAssignments)) {
    if (!allowedSlots.has(slotId)) continue;
    if (playerId === null) {
      assignments[slotId] = null;
    } else if (
      typeof playerId === 'string' &&
      playerIds.has(playerId) &&
      !usedPlayerIds.has(playerId)
    ) {
      assignments[slotId] = playerId;
      usedPlayerIds.add(playerId);
    }
  }
  return {
    players,
    formationId,
    assignments,
    keeperAtTop: record.keeperAtTop === true,
  };
}

function normalizeSavedTeam(value: unknown): SavedTeam | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<SavedTeam>;
  const snapshot = normalizeSnapshot(record);
  if (!snapshot || typeof record.id !== 'string' || !record.id || typeof record.name !== 'string') {
    return null;
  }
  const name = record.name.trim();
  if (!name) return null;
  return {
    ...snapshot,
    id: record.id,
    name,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
  };
}

export function SquadProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SquadData>(INITIAL_DATA);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const storageBlocked = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const saved = JSON.parse(raw) as Partial<SquadData>;
        if (saved.players && !Array.isArray(saved.players)) {
          throw new Error('Saved roster is not a list');
        }
        const formationId = FORMATIONS.some((item) => item.id === saved.formationId)
          ? saved.formationId!
          : INITIAL_DATA.formationId;
        setData({
          players: (saved.players ?? []).filter(isPlayer),
          formationId,
          assignments:
            saved.assignments && typeof saved.assignments === 'object'
              ? saved.assignments
              : {},
        });
      })
      .catch(() => {
        storageBlocked.current = true;
        if (active) setStorageError('Saved team data could not be read from this device.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || storageBlocked.current) return;
    let active = true;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      .then(() => {
        if (active) setStorageError(null);
      })
      .catch(() => {
        if (active) setStorageError('Changes could not be saved to this device.');
      });
    return () => {
      active = false;
    };
  }, [data, ready]);

  const beginEdit = () => {
    storageBlocked.current = false;
    setStorageError(null);
  };
  const addPlayer = (player: Player) => {
    beginEdit();
    setData((previous) => ({ ...previous, players: [...previous.players, player] }));
  };
  const addPlayers = (players: Player[]) => {
    if (!players.length) return;
    beginEdit();
    setData((previous) => ({
      ...previous,
      players: [...previous.players, ...players],
    }));
  };
  const updatePlayer = (player: Player) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      players: previous.players.map((current) => current.id === player.id ? player : current),
    }));
  };
  const deletePlayer = (playerId: string) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      players: previous.players.filter((player) => player.id !== playerId),
      assignments: Object.fromEntries(
        Object.entries(previous.assignments).map(([slotId, id]) => [
          slotId,
          id === playerId ? null : id,
        ]),
      ),
    }));
  };
  const replaceRoster = (players: Player[]) => {
    beginEdit();
    const importedIds = new Set(players.map((player) => player.id));
    setData((previous) => ({
      ...previous,
      players,
      assignments: Object.fromEntries(
        Object.entries(previous.assignments).map(([slotId, playerId]) => [
          slotId,
          playerId && importedIds.has(playerId) ? playerId : null,
        ]),
      ),
    }));
  };
  const setFormation = (formationId: string) => {
    const next = FORMATIONS.find((item) => item.id === formationId);
    if (!next) return;
    beginEdit();
    setData((previous) => {
      const validSlots = new Set(next.rows.flatMap(({ slots }) => slots.map(({ id }) => id)));
      return {
        ...previous,
        formationId,
        assignments: Object.fromEntries(
          Object.entries(previous.assignments).filter(([id]) => validSlots.has(id)),
        ),
      };
    });
  };
  const assignPlayer = (slotId: string, playerId: string | null) => {
    beginEdit();
    setData((previous) => {
      const assignments = { ...previous.assignments };
      if (playerId) {
        for (const [assignedSlot, assignedId] of Object.entries(assignments)) {
          if (assignedId === playerId) assignments[assignedSlot] = null;
        }
      }
      assignments[slotId] = playerId;
      return { ...previous, assignments };
    });
  };
  const setAssignments = (assignments: Record<string, string | null>) => {
    beginEdit();
    setData((previous) => ({ ...previous, assignments }));
  };

  const formation = FORMATIONS.find((item) => item.id === data.formationId) ?? FORMATIONS[0];
  const value = useMemo<SquadContextValue>(
    () => ({
      ...data,
      ready,
      storageError,
      formation,
      addPlayer,
      addPlayers,
      updatePlayer,
      deletePlayer,
      replaceRoster,
      setFormation,
      assignPlayer,
      setAssignments,
    }),
    [data, ready, storageError, formation],
  );
  return <SquadContext.Provider value={value}>{children}</SquadContext.Provider>;
}

export function useSquad() {
  const context = useContext(SquadContext);
  if (!context) throw new Error('useSquad must be used inside SquadProvider');
  return context;
}