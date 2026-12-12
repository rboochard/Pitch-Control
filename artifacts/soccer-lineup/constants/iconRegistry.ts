/**
 * Shared semantic icon assignments for navigation and feature identity.
 * Change an assignment here to update every place that represents that feature.
 * Small action icons (chevrons, edit, delete, add) stay local to their controls.
 */
const FEATURE_ICONS = {
  stats: 'bar-chart-2',
  teams: 'flag',
  roster: 'users',
  lineup: 'layout',
  matches: 'clipboard',
  practices: 'traffic-cone',
  calendar: 'calendar',
  settings: 'settings',
} as const;

const FIT_ICON = 'crosshair' as const;

export const APP_ICON_REGISTRY = {
  navigation: FEATURE_ICONS,
  lineupPage: {
    savedLineupSelector: FEATURE_ICONS.lineup,
  },
  rosterPage: {
    search: 'search',
    sort: 'layers',
    display: 'eye',
    formationFit: FIT_ICON,
    positionFit: FIT_ICON,
  },
  settingsCategories: {
    theme: 'sun',
    layout: 'sliders',
    match: FEATURE_ICONS.matches,
    team: FEATURE_ICONS.teams,
    data: 'archive',
    app: 'download-cloud',
    diagnostics: 'activity',
  },
  teamContext: {
    team: FEATURE_ICONS.teams,
    seasonRoster: 'folder',
  },
  teamPage: {
    clubAndSeason: 'briefcase',
    settings: 'sliders',
    season: 'calendar',
    identity: FEATURE_ICONS.teams,
    roster: FEATURE_ICONS.roster,
    matches: FEATURE_ICONS.matches,
  },
  statsContext: {
    season: 'calendar',
    club: 'briefcase',
    player: 'user',
    match: FEATURE_ICONS.matches,
  },
  matchPage: {
    selector: FEATURE_ICONS.matches,
    emptyState: FEATURE_ICONS.matches,
    dataTransfer: FEATURE_ICONS.matches,
  },
  matchEvents: {
    'good-pass': 'corner-up-right',
    shot: 'target',
    'good-tackle': 'check-circle',
    foul: 'alert-triangle',
    interception: 'shuffle',
    'good-save': 'shield',
    card: 'alert-triangle',
    goal: 'award',
  },
} as const;
