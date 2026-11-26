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

function createPracticeSessions(players) {
  const plans = [
    {
      date: '2026-09-09',
      time: '17:30',
      title: 'First Touch & Ball Mastery',
      notes: 'Warm-up with the ball, then progress from unopposed touches to pressure.',
      drills: [
        { name: 'Four-Corner First Touch', notes: 'Receive across the body and play through the next gate.', skillKeys: ['firstTouch', 'ballControl'] },
        { name: '1v1 Gates', notes: 'Attack an open gate with a change of pace.', skillKeys: ['dribbling', 'agility'] },
      ],
      observations: [
        { playerIndex: 1, skillKey: 'firstTouch', rating: 2, drillIndex: 0, notes: 'Needs another touch when pressure arrives.' },
        { playerIndex: 5, skillKey: 'ballControl', rating: 3, drillIndex: 0, notes: 'Kept the ball close through the central gates.' },
        { playerIndex: 8, skillKey: 'dribbling', rating: 4, drillIndex: 1, notes: 'Changed direction quickly and protected the ball.' },
      ],
    },
    {
      date: '2026-09-16',
      time: '17:30',
      title: 'Passing Triangles & Scanning',
      notes: 'Players checked their shoulders before receiving and called for the next pass.',
      drills: [
        { name: 'Three-Player Passing Triangle', notes: 'Two-touch passing; rotate after each sequence.', skillKeys: ['shortPassing', 'vision', 'teamwork'] },
        { name: 'Keep-Away 4v2', notes: 'Score a point for six connected passes.', skillKeys: ['firstTouch', 'decisions', 'shortPassing'] },
      ],
      observations: [
        { playerIndex: 1, skillKey: 'firstTouch', rating: 3, drillIndex: 1, notes: 'Improved first touch when checking away from pressure.' },
        { playerIndex: 6, skillKey: 'vision', rating: 3, drillIndex: 0, notes: 'Found the open side earlier in the session.' },
        { playerIndex: 10, skillKey: 'shortPassing', rating: 4, drillIndex: 0, notes: 'Consistent pace and accuracy.' },
      ],
    },
    {
      date: '2026-09-23',
      time: '17:30',
      title: 'Attendance Check-In',
      notes: 'Attendance-only practice used to demonstrate a lightweight record.',
      drills: [],
      observations: [],
    },
    {
      date: '2026-09-30',
      time: '17:30',
      title: 'Finishing Under Pressure',
      notes: 'Small groups rotated through shooting, rebounds, and goalkeeper distribution.',
      drills: [
        { name: 'First-Time Finishing', notes: 'Finish from a cutback with either foot.', skillKeys: ['finishing', 'shotPower'] },
        { name: 'Rebound Race', notes: 'Attack the rebound after the keeper’s first save.', skillKeys: ['attackingPositioning', 'finishing'] },
        { name: 'Keeper Set & React', notes: 'Set before the shot and hold the ball when possible.', skillKeys: ['positioning', 'reflexes', 'handling'] },
      ],
      observations: [
        { playerIndex: 0, skillKey: 'reflexes', rating: 3, drillIndex: 2, notes: 'Good recovery steps after the first shot.' },
        { playerIndex: 9, skillKey: 'finishing', rating: 3, drillIndex: 0, notes: 'Placed two finishes into the far corner.' },
        { playerIndex: 12, skillKey: 'shotPower', rating: 4, drillIndex: 0, notes: 'Struck through the ball with a balanced follow-through.' },
      ],
    },
    {
      date: '2026-10-07',
      time: '17:30',
      title: 'Build Out from the Back',
      notes: 'Practiced goalkeeper, center-back, and midfield options against a high press.',
      drills: [
        { name: 'Goalkeeper Distribution Pattern', notes: 'Open body shape and find the far-side outlet.', skillKeys: ['kicking', 'vision', 'communication'] },
        { name: '4v3 Build-Out Game', notes: 'Play through the press and combine into the target zone.', skillKeys: ['shortPassing', 'decisions', 'teamwork'] },
      ],
      observations: [
        { playerIndex: 0, skillKey: 'kicking', rating: 4, drillIndex: 0, notes: 'Picked out the wide target with a controlled pass.' },
        { playerIndex: 2, skillKey: 'communication', rating: 3, drillIndex: 1, notes: 'Called for support earlier in the second round.' },
        { playerIndex: 6, skillKey: 'decisions', rating: 4, drillIndex: 1, notes: 'Recognized when to play forward versus recycle.' },
      ],
    },
    {
      date: '2026-10-21',
      time: null,
      title: 'Defensive Shape & Transition',
      notes: 'Field session; time intentionally left blank to test all-day calendar entries.',
      drills: [
        { name: 'Compact 4v4 Shape', notes: 'Shift together and protect the central lane.', skillKeys: ['defensiveAwareness', 'teamwork', 'communication'] },
        { name: 'Win It and Break', notes: 'Counter into a target goal within eight seconds.', skillKeys: ['interceptions', 'pace', 'decisions'] },
      ],
      observations: [
        { playerIndex: 3, skillKey: 'defensiveAwareness', rating: 3, drillIndex: 0, notes: 'Held the line and tracked the runner.' },
        { playerIndex: 5, skillKey: 'interceptions', rating: 4, drillIndex: 1, notes: 'Anticipated the pass and started two counterattacks.' },
      ],
    },
    {
      date: '2026-11-04',
      time: '17:30',
      title: 'Speed of Play',
      notes: 'Three-team possession game with quick transitions between rounds.',
      drills: [
        { name: 'Rondo to Target', notes: 'Play forward after winning the ball.', skillKeys: ['firstTouch', 'shortPassing', 'decisions'] },
        { name: 'Two-Touch End Zone', notes: 'Move the ball quickly to a teammate arriving in the end zone.', skillKeys: ['vision', 'teamwork', 'stamina'] },
      ],
      observations: [
        { playerIndex: 1, skillKey: 'firstTouch', rating: 4, drillIndex: 0, notes: 'Received cleanly and played forward under pressure.' },
        { playerIndex: 7, skillKey: 'vision', rating: 4, drillIndex: 1, notes: 'Found diagonal options before the defense shifted.' },
        { playerIndex: 11, skillKey: 'stamina', rating: 4, drillIndex: 1, notes: 'Maintained high work rate through the final round.' },
      ],
    },
    {
      date: '2026-11-11',
      time: '17:30',
      title: 'Set Pieces & Team Shape',
      notes: 'Reviewed corner assignments and defensive restarts.',
      drills: [
        { name: 'Attacking Corners', notes: 'Mix near-post runs with a late edge-of-box option.', skillKeys: ['heading', 'attackingPositioning', 'communication'] },
        { name: 'Restart Organization', notes: 'Confirm marks, second balls, and the outlet player.', skillKeys: ['defensiveAwareness', 'teamwork', 'decisions'] },
      ],
      observations: [
        { playerIndex: 0, skillKey: 'communication', rating: 4, drillIndex: 1, notes: 'Organized the defensive line before the restart.' },
        { playerIndex: 3, skillKey: 'heading', rating: 3, drillIndex: 0, notes: 'Timed the run well; keep working on directing the header.' },
        { playerIndex: 9, skillKey: 'attackingPositioning', rating: 4, drillIndex: 0, notes: 'Attacked the near-post space decisively.' },
      ],
    },
    {
      date: '2026-11-18',
      time: '17:30',
      title: 'Pressing Triggers & Counterattack',
      notes: 'Recognize a backward pass as the cue to press together.',
      drills: [
        { name: 'Pressing Cue Game', notes: 'Win the ball within five seconds of the trigger.', skillKeys: ['workRate', 'teamwork', 'defensiveAwareness'] },
        { name: 'Three-Pass Counter', notes: 'Break forward with purposeful first and second passes.', skillKeys: ['firstTouch', 'dribbling', 'shortPassing'] },
      ],
      observations: [
        { playerIndex: 1, skillKey: 'firstTouch', rating: 4, drillIndex: 1, notes: 'Progress from September: secure first touch and fast release.' },
        { playerIndex: 4, skillKey: 'workRate', rating: 4, drillIndex: 0, notes: 'Led the press and recovered quickly.' },
        { playerIndex: 8, skillKey: 'dribbling', rating: 4, drillIndex: 1, notes: 'Carried into space before choosing the pass.' },
      ],
    },
    {
      date: '2026-11-23',
      time: '17:30',
      title: 'Recovery & Ball Mastery',
      notes: 'Lower-intensity session after the weekend fixture.',
      drills: [
        { name: 'Juggling Ladder', notes: 'Alternate feet, thighs, and controlled partner passes.', skillKeys: ['ballControl', 'agility'] },
        { name: 'Passing Gates', notes: 'Choose a gate before receiving and play with the next touch.', skillKeys: ['firstTouch', 'shortPassing', 'vision'] },
      ],
      observations: [
        { playerIndex: 5, skillKey: 'ballControl', rating: 4, drillIndex: 0, notes: 'Kept the ball close while changing surfaces.' },
        { playerIndex: 6, skillKey: 'vision', rating: 4, drillIndex: 1, notes: 'Scanned before receiving and chose a useful gate.' },
      ],
    },
    {
      date: '2026-11-25',
      time: '17:30',
      title: 'Finishing & Goalkeeper Reactions',
      notes: 'Finishing circuit with a goalkeeper rotation and rebound phase.',
      drills: [
        { name: 'Finish Across Goal', notes: 'Set the ball out of the feet and finish away from the keeper.', skillKeys: ['finishing', 'shotPower'] },
        { name: 'Reaction Saves', notes: 'Keeper adjusts after a deflection and secures the second ball.', skillKeys: ['reflexes', 'handling', 'positioning'] },
      ],
      observations: [
        { playerIndex: 0, skillKey: 'reflexes', rating: 4, drillIndex: 1, notes: 'Tracked the deflection and held the final attempt.' },
        { playerIndex: 9, skillKey: 'finishing', rating: 4, drillIndex: 0, notes: 'Built on September’s placement work.' },
        { playerIndex: 12, skillKey: 'shotPower', rating: 4, drillIndex: 0, notes: 'Balanced strike with consistent technique.' },
      ],
    },
    {
      date: '2026-11-26',
      time: '17:30',
      title: 'Small-Sided Play & Review',
      notes: 'Current-day sample session for testing the calendar and player progress views.',
      drills: [
        { name: '4v4 Plus Targets', notes: 'Find a target player to switch the point of attack.', skillKeys: ['shortPassing', 'vision', 'teamwork'] },
        { name: 'Finish the Transition', notes: 'Complete the counterattack with a shot on target.', skillKeys: ['finishing', 'attackingPositioning'] },
      ],
      observations: [
        { playerIndex: 1, skillKey: 'firstTouch', rating: 4, drillIndex: 0, notes: 'Consistent under pressure after a season of focused practice.' },
        { playerIndex: 9, skillKey: 'finishing', rating: 4, drillIndex: 1, notes: 'Good movement to create a clear shooting lane.' },
      ],
    },
    {
      date: '2026-11-28',
      time: '10:00',
      title: 'Weekend Team Scrimmage',
      notes: 'Upcoming session with no attendance marked yet.',
      drills: [
        { name: 'Conditioned Scrimmage', notes: 'Three passes before a shot; rotate captains each round.', skillKeys: ['teamwork', 'stamina', 'decisions'] },
      ],
      observations: [],
      upcoming: true,
    },
    {
      date: '2026-11-30',
      time: '17:30',
      title: 'Season Wrap-Up Skills Circuit',
      notes: 'Plan for the final week of the Fall 2026 season.',
      drills: [
        { name: 'Player Choice Circuit', notes: 'Each group chooses a focus skill and sets a challenge.', skillKeys: ['firstTouch', 'dribbling', 'communication'] },
      ],
      observations: [],
      upcoming: true,
    },
  ];

  return plans.map((plan, sessionIndex) => {
    const id = `pc-demo-practice-${plan.date}`;
    const drills = plan.drills.map((drill, drillIndex) => ({
      id: `${id}-drill-${drillIndex + 1}`,
      ...drill,
    }));
    const attendance = players.map((player, playerIndex) => {
      let status = null;
      if (!plan.upcoming) {
        if (playerIndex === (sessionIndex + 2) % players.length) status = 'excused';
        else if (playerIndex === (sessionIndex * 3) % players.length) status = 'absent';
        else status = 'present';
      }
      return {
        playerId: player.id,
        playerName: player.nickname.trim() || [player.firstName, player.lastName].filter(Boolean).join(' '),
        jerseyNumber: player.jerseyNumber,
        status,
      };
    });
    const observations = (plan.observations ?? []).map((observation, index) => ({
      id: `${id}-observation-${index + 1}`,
      playerId: players[observation.playerIndex].id,
      playerName: players[observation.playerIndex].nickname.trim() ||
        [players[observation.playerIndex].firstName, players[observation.playerIndex].lastName].filter(Boolean).join(' '),
      skillKey: observation.skillKey,
      rating: observation.rating,
      notes: observation.notes,
      drillId: drills[observation.drillIndex]?.id ?? null,
      recordedAt: `${plan.date}T18:${String(10 + index * 5).padStart(2, '0')}:00.000Z`,
    }));
    return {
      id,
      date: plan.date,
      time: plan.time,
      title: plan.title,
      notes: plan.notes,
      attendance,
      drills,
      observations,
      createdAt: `${plan.date}T14:00:00.000Z`,
      updatedAt: `${plan.date}T19:00:00.000Z`,
    };
  });
}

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
    practiceSessions: isDetailedSample ? createPracticeSessions(rosterPlayers) : [],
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
