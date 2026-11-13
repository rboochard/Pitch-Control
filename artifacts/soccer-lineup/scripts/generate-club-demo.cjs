const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = JSON.parse(
  fs.readFileSync(path.join(root, 'test-data/pitch-control-demo-season.json'), 'utf8'),
);
const sourceRoster = source.rosters[0];
const sourcePlayers = sourceRoster.players;
const sourceLineups = sourceRoster.savedLineups ?? [];

const clubs = [
  {
    id: 'pc-demo-club-expanded-northstar',
    name: 'Northstar Soccer Club',
    abbreviation: 'NSC',
    affiliation: 'West Michigan Youth Soccer',
    contactName: 'Jordan Lee',
    contactPhone: '1 (616) 555-0142',
  },
  {
    id: 'pc-demo-club-expanded-lakeside',
    name: 'Lakeside Athletic Club',
    abbreviation: 'LAC',
    affiliation: 'Michigan Youth Soccer Association',
    contactName: 'Morgan Reyes',
    contactPhone: '1 (231) 555-0186',
  },
];

const teams = [
  { id: 'pc-demo-team-northstar-u12-blue', clubId: clubs[0].id, name: 'Northstar U12 Blue', abbreviation: 'N12B', includeRatings: true },
  { id: 'pc-demo-team-northstar-u12-white', clubId: clubs[0].id, name: 'Northstar U12 White', abbreviation: 'N12W', includeRatings: true },
  { id: 'pc-demo-team-northstar-u12-green', clubId: clubs[0].id, name: 'Northstar U12 Green', abbreviation: 'N12G', includeRatings: true },
  { id: 'pc-demo-team-northstar-u12-select', clubId: clubs[0].id, name: 'Northstar U12 Select', abbreviation: 'N12S', includeRatings: true },
  { id: 'pc-demo-team-northstar-u12-academy', clubId: clubs[0].id, name: 'Northstar U12 Academy', abbreviation: 'N12A', includeRatings: true },
  { id: 'pc-demo-team-lakeside-u12-red', clubId: clubs[1].id, name: 'Lakeside U12 Red', abbreviation: 'L12R', includeRatings: true },
  { id: 'pc-demo-team-lakeside-u12-black', clubId: clubs[1].id, name: 'Lakeside U12 Black', abbreviation: 'L12K', includeRatings: true },
];

const seasons = [
  { id: 'pc-demo-season-fall-2024', name: 'Fall 2024', startDate: '2024-08-01', endDate: '2024-11-30' },
  { id: 'pc-demo-season-spring-2025', name: 'Spring 2025', startDate: '2025-03-01', endDate: '2025-06-30' },
  { id: 'pc-demo-season-fall-2025', name: 'Fall 2025', startDate: '2025-08-01', endDate: '2025-11-30' },
  { id: 'pc-demo-season-spring-2026', name: 'Spring 2026', startDate: '2026-03-01', endDate: '2026-06-30' },
  { id: 'pc-demo-season-fall-2026', name: 'Fall 2026', startDate: '2026-08-01', endDate: '2026-11-30' },
];

const teamSeasonIds = new Map([
  [teams[0].id, [seasons[0].id, seasons[1].id, seasons[2].id, seasons[4].id]],
  [teams[1].id, [seasons[2].id, seasons[3].id, seasons[4].id]],
  [teams[2].id, [seasons[2].id, seasons[3].id, seasons[4].id]],
  [teams[3].id, [seasons[2].id, seasons[4].id]],
  [teams[4].id, [seasons[2].id, seasons[3].id, seasons[4].id]],
  [teams[5].id, [seasons[2].id, seasons[4].id]],
  [teams[6].id, [seasons[3].id, seasons[4].id]],
]);

const compactSeason = (seasonId) => seasonId.replace('pc-demo-season-', '');
const pad = (value) => String(value + 1).padStart(2, '0');

function createRoster(team, seasonId) {
  const season = seasons.find((item) => item.id === seasonId);
  const isDetailedSample = team.id === teams[0].id && seasonId === seasons[4].id;
  const rosterPlayers = isDetailedSample ? sourcePlayers : sourcePlayers.slice(0, 11);
  const { modelProfile: _modelProfile, ...compactRosterSource } = sourceRoster;
  const rosterId = `pc-demo-roster-${team.id.replace('pc-demo-team-', '')}-${compactSeason(seasonId)}`;
  const playerIds = new Map(
    rosterPlayers.map((player, index) => [
      player.id,
      isDetailedSample ? player.id : `${rosterId}-p${pad(index)}`,
    ]),
  );
  const identityPrefix = team.id === teams[0].id ? 'pc-demo-player' : `${team.id}-person`;
  const players = rosterPlayers.map((player, index) => {
    const cloned = {
      ...player,
      id: playerIds.get(player.id),
      identityId: team.id === teams[0].id
        ? player.identityId
        : `${identityPrefix}-${pad(index)}`,
    };
    if (!isDetailedSample) cloned.ratings = {};
    return cloned;
  });
  const lineupIdMap = new Map(sourceLineups.map((lineup, index) => [
    lineup.id,
    isDetailedSample ? lineup.id : `${rosterId}-lineup-${index + 1}`,
  ]));
  const savedLineups = sourceLineups.map((lineup) => ({
    ...lineup,
    id: lineupIdMap.get(lineup.id),
    name: lineup.name,
    assignments: Object.fromEntries(
      Object.entries(lineup.assignments ?? {}).map(([position, playerId]) => [
        position,
        playerIds.get(playerId) ?? playerId,
      ]),
    ),
    updatedAt: `${season.endDate}T12:00:00.000Z`,
  }));
  const assignments = Object.fromEntries(
    Object.entries(sourceRoster.assignments ?? {}).map(([position, playerId]) => [
      position,
      playerIds.get(playerId) ?? playerId,
    ]),
  );

  return {
    ...(isDetailedSample ? sourceRoster : compactRosterSource),
    id: rosterId,
    name: `${team.name} · ${season.name}`,
    clubId: team.clubId,
    teamId: team.id,
    seasonId,
    updatedAt: `${season.endDate}T12:00:00.000Z`,
    players,
    assignments,
    savedLineups,
    activeLineupId: lineupIdMap.get(sourceRoster.activeLineupId) ?? null,
    matches: isDetailedSample ? sourceRoster.matches : [],
    nextGameNumber: isDetailedSample ? sourceRoster.nextGameNumber : 1,
    activeMatchId: isDetailedSample ? sourceRoster.activeMatchId : null,
  };
}

const rosters = teams.flatMap((team) =>
  teamSeasonIds.get(team.id).map((seasonId) => createRoster(team, seasonId)),
);

const archive = {
  format: 'pitch-control-seasons',
  version: 1,
  exportedAt: '2026-11-13T12:00:00.000Z',
  clubs,
  teams,
  seasons,
  rosters,
  opponents: source.opponents ?? [],
  customFormations: source.customFormations ?? [],
};

fs.writeFileSync(
  path.join(root, 'test-data/pitch-control-club-demo.json'),
  `${JSON.stringify(archive, null, 2)}\n`,
);
console.log(`Generated ${clubs.length} clubs, ${teams.length} teams, ${seasons.length} seasons, ${rosters.length} season rosters.`);
