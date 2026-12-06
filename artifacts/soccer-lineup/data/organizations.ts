import {
  legacyBackFootSetting,
  normalizeFootFitPreferences,
  type FootFitPreferences,
} from './footFitPreferences';

export interface ClubRecord {
  id: string;
  name: string;
  abbreviation: string;
  affiliation?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
}

export type TeamWarmupCategory = 'calisthenics' | 'stretches' | 'warmupDrills';

export interface TeamWarmupPlan {
  calisthenics: string[];
  stretches: string[];
  warmupDrills: string[];
}

export const TEAM_WARMUP_CATEGORIES: {
  id: TeamWarmupCategory;
  label: string;
}[] = [
  { id: 'calisthenics', label: 'Calisthenics' },
  { id: 'stretches', label: 'Stretches' },
  { id: 'warmupDrills', label: 'Warm-up drills' },
];

export function normalizeTeamWarmupPlan(value: unknown): TeamWarmupPlan {
  const record = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Partial<Record<TeamWarmupCategory, unknown>>
    : {};
  const normalizeActivities = (activities: unknown): string[] => {
    if (!Array.isArray(activities)) return [];
    const seen = new Set<string>();
    return activities.slice(0, 20).flatMap((activity) => {
      const name = cleanText(activity, 100);
      const key = name.toLocaleLowerCase();
      if (!name || seen.has(key)) return [];
      seen.add(key);
      return [name];
    });
  };
  return {
    calisthenics: normalizeActivities(record.calisthenics),
    stretches: normalizeActivities(record.stretches),
    warmupDrills: normalizeActivities(record.warmupDrills),
  };
}

export interface TeamRecord {
  id: string;
  clubId: string;
  name: string;
  abbreviation: string;
  includeRatings: boolean;
  preferOppositeFootForBacks: boolean;
  footFitPreferences: FootFitPreferences;
  homeVenueAddress: string;
  homeVenueMapsUrl: string;
  coachName?: string;
  coachPhone?: string;
  coachEmail?: string;
  /** Per-half override; null/undefined uses the current age-group default. */
  halfLengthMinutes?: number | null;
  warmupPlan: TeamWarmupPlan;
}

export interface OpponentRecord {
  id: string;
  name: string;
  abbreviation: string;
  venueAddress: string;
  mapsUrl: string;
}

export type OpponentInput = Omit<OpponentRecord, 'id'> & { id?: string };

export function normalizeGoogleMapsUrl(value: unknown): string {
  const candidate = typeof value === 'string' ? value.trim().slice(0, 500) : '';
  if (!candidate) return '';
  const parts = candidate.match(/^https:\/\/([^/?#:]+)(\/[^?#]*)?(?:\?[^#]*)?(?:#.*)?$/i);
  if (!parts) return '';
  const host = parts[1].toLowerCase();
  const pathname = parts[2] || '/';
  const isGoogleMapsHost =
    host === 'maps.app.goo.gl' ||
    /^google\.(?:com|[a-z]{2,3}|co\.[a-z]{2})$/.test(host) ||
    /^www\.google\.(?:com|[a-z]{2,3}|co\.[a-z]{2})$/.test(host) ||
    /^maps\.google\.(?:com|[a-z]{2,3}|co\.[a-z]{2})$/.test(host) ||
    (host === 'goo.gl' && /^\/maps(?:\/|$)/.test(pathname));
  return isGoogleMapsHost ? candidate : '';
}

export function getGoogleMapsAddress(value: unknown): string {
  const normalizedUrl = normalizeGoogleMapsUrl(value);
  if (!normalizedUrl) return '';

  const coordinateOnly = (value: string) =>
    /^-?\d+(?:\.\d+)?\s*[, ]\s*-?\d+(?:\.\d+)?$/.test(value);
  const decode = (value: string) => {
    try {
      return decodeURIComponent(value.replace(/\+/g, ' '));
    } catch {
      return value.replace(/\+/g, ' ');
    }
  };
  const cleanCandidate = (value: string | null | undefined) => {
    if (!value) return '';
    const candidate = decode(value).replace(/\s+/g, ' ').trim();
    return candidate && !coordinateOnly(candidate) ? cleanText(candidate, 160) : '';
  };

  const queryKeys = ['query', 'q', 'destination', 'daddr', 'address', 'place'];
  const parts = normalizedUrl.match(/^https:\/\/[^/?#]+([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/i);
  if (!parts) return '';
  for (const rawParams of [parts[2] ?? '', (parts[3] ?? '').replace(/^\??/, '')]) {
    for (const rawPair of rawParams.split('&')) {
      const separator = rawPair.indexOf('=');
      if (separator < 0) continue;
      const key = decode(rawPair.slice(0, separator)).toLowerCase();
      if (queryKeys.includes(key)) {
        const candidate = cleanCandidate(rawPair.slice(separator + 1));
        if (candidate) return candidate;
      }
    }
  }

  const placeOrSearchPath = (parts[1] ?? '').match(/\/maps\/(?:place|search)\/([^/]+)/i);
  return placeOrSearchPath ? cleanCandidate(placeOrSearchPath[1]) : '';
}

export function getTeamVenueAddress(address: string, mapsUrl?: string): string {
  return cleanText(address, 160) || getGoogleMapsAddress(mapsUrl);
}

export function compactVenueAddress(address: string): string {
  const abbreviations: Record<string, string> = {
    avenue: 'Ave',
    boulevard: 'Blvd',
    circle: 'Cir',
    court: 'Ct',
    drive: 'Dr',
    highway: 'Hwy',
    lane: 'Ln',
    parkway: 'Pkwy',
    place: 'Pl',
    road: 'Rd',
    street: 'St',
    terrace: 'Ter',
    trail: 'Trl',
  };
  return cleanText(address, 160).replace(
    /\b(Avenue|Boulevard|Circle|Court|Drive|Highway|Lane|Parkway|Place|Road|Street|Terrace|Trail)\b/gi,
    (word) => abbreviations[word.toLowerCase()],
  );
}

export function googleMapsUrlForVenue(address: string, mapsUrl?: string): string | null {
  const directUrl = normalizeGoogleMapsUrl(mapsUrl);
  if (directUrl) return directUrl;
  return googleMapsSearchUrl(address);
}

export function googleMapsSearchUrl(query: string): string | null {
  const search = query.trim();
  return search
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(search)}`
    : null;
}

export function normalizeOpponents(value: unknown): OpponentRecord[] {
  if (!Array.isArray(value)) return [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Partial<OpponentRecord>;
    const id = cleanText(raw.id, 80);
    const name = cleanText(raw.name, 60);
    const nameKey = name.toLocaleLowerCase();
    if (!id || !name || seenIds.has(id) || seenNames.has(nameKey)) return [];
    seenIds.add(id);
    seenNames.add(nameKey);
    return [{
      id,
      name,
      abbreviation: normalizeTeamAbbreviation(raw.abbreviation, name),
      venueAddress: cleanText(raw.venueAddress, 160),
      mapsUrl: normalizeGoogleMapsUrl(raw.mapsUrl),
    }];
  });
}

export function mergeOpponentDirectory(
  existingValue: unknown,
  incomingValue: unknown,
): { opponents: OpponentRecord[]; idMap: Map<string, string>; added: number } {
  const opponents = normalizeOpponents(existingValue);
  const initialLength = opponents.length;
  const idMap = new Map<string, string>();
  const usedIds = new Set(opponents.map((opponent) => opponent.id));
  for (const incoming of normalizeOpponents(incomingValue)) {
    const sameName = (opponent: OpponentRecord) =>
      opponent.name.toLocaleLowerCase() === incoming.name.toLocaleLowerCase();
    const sameId = opponents.find((opponent) => opponent.id === incoming.id);
    const existing = sameId && sameName(sameId)
      ? sameId
      : opponents.find(sameName);
    if (existing) {
      idMap.set(incoming.id, existing.id);
      existing.venueAddress ||= incoming.venueAddress;
      existing.mapsUrl ||= incoming.mapsUrl;
      continue;
    }
    let id = incoming.id;
    while (usedIds.has(id)) id = makeOrganizationId('opponent');
    usedIds.add(id);
    idMap.set(incoming.id, id);
    opponents.push({ ...incoming, id });
  }
  return { opponents, idMap, added: opponents.length - initialLength };
}

export interface SeasonRecord {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface SeasonRosterInput {
  clubName: string;
  clubAbbreviation: string;
  clubAffiliation?: string;
  clubContactName?: string;
  clubContactPhone?: string;
  clubContactEmail?: string;
  teamName: string;
  teamAbbreviation: string;
  teamCoachName?: string;
  teamCoachPhone?: string;
  teamCoachEmail?: string;
  seasonName: string;
  startDate: string;
  endDate: string;
  rosterLabel: string;
}

export function seasonNameForStartDate(startDate: string): string | null {
  if (!isValidDateValue(startDate)) return null;
  const month = Number(startDate.slice(5, 7));
  const season = month === 12 || month <= 2
    ? 'Winter'
    : month <= 5
      ? 'Spring'
      : month <= 7
        ? 'Summer'
        : 'Fall';
  return `${season} ${startDate.slice(0, 4)}`;
}

export function getTeamSeasons(
  teamId: string | undefined,
  rosters: Array<{ teamId?: string; seasonId?: string }>,
  seasons: SeasonRecord[],
): SeasonRecord[] {
  if (!teamId) return [];
  const seasonIds = new Set(
    rosters.filter((roster) => roster.teamId === teamId).map((roster) => roster.seasonId),
  );
  return seasons
    .filter((season) => seasonIds.has(season.id) && season.startDate && season.endDate)
    .sort((first, second) => second.startDate.localeCompare(first.startDate));
}

export function generateTeamAbbreviation(name: string): string {
  const compact = name.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!compact) return '';
  const words = name.toUpperCase().match(/[A-Z0-9]+/g) ?? [];
  const initials = words.map((word) => word[0]).join('');
  return (initials.length >= 3 ? initials : compact).slice(0, 4);
}

export function normalizeTeamAbbreviation(value: unknown, fallbackName = ''): string {
  const compact = typeof value === 'string' ? value.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  return compact.length >= 3 ? compact.slice(0, 4) : generateTeamAbbreviation(fallbackName);
}

export interface SeasonRosterReference {
  id: string;
  name: string;
  clubId?: string;
  teamId?: string;
  seasonId?: string;
}

export interface NormalizedOrganizationData {
  clubs: ClubRecord[];
  teams: TeamRecord[];
  seasons: SeasonRecord[];
  rosterReferences: (SeasonRosterReference & {
    clubId: string;
    teamId: string;
    seasonId: string;
  })[];
}

export function formatSeasonRosterPath(
  roster: { clubId: string; teamId: string; seasonId: string },
  clubs: ClubRecord[],
  teams: TeamRecord[],
  seasons: SeasonRecord[],
): string {
  const club = clubs.find((item) => item.id === roster.clubId);
  const team = teams.find((item) => item.id === roster.teamId);
  const season = seasons.find((item) => item.id === roster.seasonId);
  return [
    club?.abbreviation || club?.name,
    team?.abbreviation || team?.name,
    season?.name === 'Dates not set' ? 'Season dates needed' : season?.name,
  ].filter(Boolean).join(' · ');
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function isValidUsPhoneNumber(value: string): boolean {
  const hasCountryPrefix = /^\s*\+?1(?:\s|\(|-)/.test(value);
  const digits = value.replace(/\D/g, '');
  const nationalDigits = (hasCountryPrefix || digits.length === 11) && digits.startsWith('1')
    ? digits.slice(1)
    : digits;
  return nationalDigits.length === 10;
}

export function formatUsPhoneNumber(value: string): string {
  const hasCountryPrefix = /^\s*\+?1(?:\s|\(|-)/.test(value);
  let digits = value.replace(/\D/g, '');
  if ((hasCountryPrefix || digits.length === 11) && digits.startsWith('1')) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);
  if (!digits) return '';

  const areaCode = digits.slice(0, 3);
  const exchange = digits.slice(3, 6);
  const subscriber = digits.slice(6, 10);
  return `1 (${areaCode}${digits.length >= 3 ? ')' : ''}${exchange ? ` ${exchange}` : ''}${subscriber ? `-${subscriber}` : ''}`;
}

export function normalizeUsPhoneNumber(value: unknown): string {
  const phone = cleanText(value, 24);
  return isValidUsPhoneNumber(phone) ? formatUsPhoneNumber(phone) : phone;
}

export function normalizeClubContactEmail(value: unknown): string {
  return cleanText(value, 254);
}

export function isValidClubContactEmail(value: string): boolean {
  const email = value.trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidDateValue(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalizeClubs(value: unknown): ClubRecord[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Partial<ClubRecord>;
    const id = cleanText(raw.id, 80);
    const name = cleanText(raw.name, 48);
    if (!id || !name || seen.has(id)) return [];
    seen.add(id);
    return [{
      id,
      name,
      abbreviation: cleanText(raw.abbreviation, 12),
      affiliation: cleanText(raw.affiliation, 80),
      contactName: cleanText(raw.contactName, 60),
      contactPhone: normalizeUsPhoneNumber(raw.contactPhone),
      contactEmail: normalizeClubContactEmail(raw.contactEmail),
    }];
  });
}

function normalizeTeams(value: unknown): TeamRecord[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Partial<TeamRecord>;
    const id = cleanText(raw.id, 80);
    const clubId = cleanText(raw.clubId, 80);
    const name = cleanText(raw.name, 48);
    if (!id || !clubId || !name || seen.has(id)) return [];
    seen.add(id);
    const footFitPreferences = normalizeFootFitPreferences(
      raw.footFitPreferences,
      raw.preferOppositeFootForBacks === true,
    );
    return [{
      id,
      clubId,
      name,
      abbreviation: normalizeTeamAbbreviation(raw.abbreviation, name),
      includeRatings: typeof raw.includeRatings === 'boolean' ? raw.includeRatings : true,
      preferOppositeFootForBacks: legacyBackFootSetting(footFitPreferences),
      footFitPreferences,
      homeVenueAddress: cleanText(raw.homeVenueAddress, 160),
      homeVenueMapsUrl: normalizeGoogleMapsUrl(raw.homeVenueMapsUrl),
      coachName: cleanText(raw.coachName, 60),
      coachPhone: normalizeUsPhoneNumber(raw.coachPhone),
      coachEmail: normalizeClubContactEmail(raw.coachEmail),
      halfLengthMinutes: Number.isInteger(raw.halfLengthMinutes) &&
        (raw.halfLengthMinutes as number) >= 5 &&
        (raw.halfLengthMinutes as number) <= 60
        ? raw.halfLengthMinutes as number
        : null,
      warmupPlan: normalizeTeamWarmupPlan(raw.warmupPlan),
    }];
  });
}

function normalizeSeasons(value: unknown): SeasonRecord[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Partial<SeasonRecord>;
    const id = cleanText(raw.id, 80);
    const name = cleanText(raw.name, 48);
    const startDate = cleanText(raw.startDate, 10);
    const endDate = cleanText(raw.endDate, 10);
    const isUnassignedLegacySeason = !startDate && !endDate && name === 'Dates not set';
    if (
      !id ||
      !name ||
      seen.has(id) ||
      (!isUnassignedLegacySeason &&
        (!isValidDateValue(startDate) || !isValidDateValue(endDate) || startDate > endDate))
    ) {
      return [];
    }
    seen.add(id);
    return [{
      id,
      name: isUnassignedLegacySeason ? name : seasonNameForStartDate(startDate) ?? name,
      startDate,
      endDate,
    }];
  });
}

export function normalizeOrganizationData(
  value: { clubs?: unknown; teams?: unknown; seasons?: unknown },
  rosterReferences: SeasonRosterReference[],
): NormalizedOrganizationData {
  const clubs = normalizeClubs(value.clubs);
  const teams = normalizeTeams(value.teams).filter((team) => clubs.some((club) => club.id === team.clubId));
  const seasons = normalizeSeasons(value.seasons);
  const hasLegacyRosters = rosterReferences.length > 0;

  if (!clubs.length && hasLegacyRosters) {
    clubs.push({ id: 'club_default', name: 'My Club', abbreviation: '' });
  }
  const defaultClub = clubs[0] ?? null;
  const referencedClubIds = new Set(clubs.map((club) => club.id));
  const referencedTeamIds = new Set(teams.map((team) => team.id));
  const referencedSeasonIds = new Set(seasons.map((season) => season.id));

  const normalizedRosterReferences = rosterReferences.map((roster) => {
    let clubId = roster.clubId && referencedClubIds.has(roster.clubId) ? roster.clubId : defaultClub?.id;
    if (!clubId) {
      clubId = 'club_default';
      clubs.push({ id: clubId, name: 'My Club', abbreviation: '' });
      referencedClubIds.add(clubId);
    }

    let teamId = roster.teamId && referencedTeamIds.has(roster.teamId) ? roster.teamId : undefined;
    if (!teamId) {
      teamId = `team_legacy_${roster.id}`;
      if (!referencedTeamIds.has(teamId)) {
        teams.push({
          id: teamId,
          clubId,
          name: cleanText(roster.name, 48) || 'Team',
          abbreviation: '',
          includeRatings: true,
          preferOppositeFootForBacks: false,
          footFitPreferences: normalizeFootFitPreferences(null),
          homeVenueAddress: '',
          homeVenueMapsUrl: '',
          warmupPlan: normalizeTeamWarmupPlan(null),
        });
        referencedTeamIds.add(teamId);
      }
    }
    const team = teams.find((item) => item.id === teamId);
    if (team && team.clubId !== clubId) clubId = team.clubId;

    let seasonId = roster.seasonId && referencedSeasonIds.has(roster.seasonId)
      ? roster.seasonId
      : `season_dates_missing_${roster.id}`;
    if (!referencedSeasonIds.has(seasonId)) {
      seasons.push({ id: seasonId, name: 'Dates not set', startDate: '', endDate: '' });
      referencedSeasonIds.add(seasonId);
    }
    return { ...roster, clubId, teamId, seasonId };
  }).filter((roster): roster is NonNullable<typeof roster> => roster !== null);

  return {
    clubs,
    teams,
    seasons,
    rosterReferences: normalizedRosterReferences,
  };
}

export function makeOrganizationId(prefix: 'club' | 'team' | 'season' | 'opponent'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
