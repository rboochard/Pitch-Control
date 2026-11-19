import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Crosshair,
  Eye,
  Flag,
  HelpCircle,
  Layers3,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

type PreviewMode = "current-closed" | "current-open" | "suggested-open";

const roster = [
  { number: "9", name: "Aaron", position: "Forward", foot: "Right foot" },
  { number: "—", name: "Alex", position: "Unassigned", foot: "" },
  { number: "07", name: "Brantley", position: "Winger", foot: "Left foot" },
  { number: "19", name: "Brice", position: "Center back", foot: "Right foot" },
  { number: "70", name: "Clyde", position: "Midfielder", foot: "Right foot" },
  { number: "14", name: "Damon", position: "Defender", foot: "Left foot" },
  { number: "4", name: "Jacei", position: "Center back", foot: "Right foot" },
  { number: "50", name: "Jeffery", position: "Attacking mid", foot: "Right foot" },
  { number: "29", name: "Jerry", position: "Forward", foot: "Left foot" },
  { number: "80", name: "Kaja", position: "Midfielder", foot: "Right foot" },
];

const roleFits = [
  { code: "ST", name: "Jeffery", score: 84, supports: "Finishing · Pace", limit: "Aerial play", other: "2" },
  { code: "LW", name: "Aaron", score: 79, supports: "Dribbling · Acceleration", limit: "Crossing", other: "3" },
  { code: "CM", name: "Clyde", score: 76, supports: "Passing · Stamina", limit: "First touch", other: "2" },
  { code: "GK", name: "Makena", score: 72, supports: "Reflexes · Handling", limit: "Distribution", other: "1" },
];

function ToolButton({
  icon: Icon,
  label,
  active = false,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
}) {
  return (
    <div className={`tool-button${active ? " tool-button-active" : ""}`}>
      <Icon size={16} strokeWidth={1.8} />
      <span>{label}</span>
      <ChevronDown size={14} className="tool-chevron" />
    </div>
  );
}

function TeamPicker() {
  return (
    <div className="team-picker-row">
      <div className="team-picker">
        <LayoutGrid size={16} />
        <span>CMFC · 14U · Fall 2026</span>
        <ChevronDown size={15} />
      </div>
      <div className="team-stats-shortcut" aria-label="Team stats">
        <BarChart3 size={17} />
      </div>
    </div>
  );
}

function PositionFitHeader({ expanded }: { expanded: boolean }) {
  return (
    <div className={`fit-header${expanded ? " fit-header-open" : ""}`}>
      <Crosshair size={18} className="fit-header-icon" strokeWidth={1.8} />
      <div className="fit-header-copy">
        <div className="fit-header-title">Position Fit</div>
        <div className="fit-header-summary">
          {expanded ? "4-3-3 · Provisional" : "7/11 rated roles · 4-3-3"}
        </div>
      </div>
      {expanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
    </div>
  );
}

function CurrentCollapsedFit() {
  return (
    <section className="fit-section">
      <PositionFitHeader expanded={false} />
    </section>
  );
}

function CurrentExpandedFit() {
  const positions = [
    { code: "ST", name: "Jeffery", score: 84, support: "Supports: Finishing · Pace", limit: "Limits: Aerial play · 8/10 key skills rated" },
    { code: "LW", name: "Aaron", score: 79, support: "Supports: Dribbling · Acceleration", limit: "Limits: Crossing · 7/10 key skills rated" },
    { code: "CM", name: "Clyde", score: 76, support: "Supports: Passing · Stamina", limit: "Limits: First touch · 6/10 key skills rated" },
    { code: "GK", name: "Makena", score: 72, support: "Supports: Reflexes · Handling", limit: "Limits: Distribution · 5/10 key skills rated" },
  ];
  return (
    <section className="fit-section current-fit-section">
      <PositionFitHeader expanded />
      <div className="current-expanded">
        <div className="current-fit-heading">
          <span>Player roles · 4-3-3</span>
          <button className="help-button" aria-label="Recommended player roles">
            <HelpCircle size={15} />
          </button>
        </div>
        <p className="current-explanation">
          Three central midfielders support two wingers and a striker.
        </p>
        <p className="current-meta">
          7/11 roles have rated matches · 68% average key-skill coverage · Provisional
        </p>
        <div className="current-role-list">
          {positions.map((position) => (
            <div className="current-role-wrap" key={position.code}>
              <article className="current-role-row">
                <span className="current-role-code">{position.code}</span>
                <div className="current-role-copy">
                  <strong>{position.name}</strong>
                  <span>{position.support}</span>
                  <span>{position.limit}</span>
                </div>
                <div className="current-score">
                  {position.score}<small>/100</small>
                </div>
              </article>
              <div className="current-alternatives">
                Other position fits <span>2</span><ChevronDown size={14} />
              </div>
            </div>
          ))}
        </div>
        <div className="current-other-heading">Other roster options</div>
        <p className="current-meta">Not used in the best one-to-one starting assignment.</p>
        <div className="current-role-row current-unassigned">
          <span className="current-role-code">RW</span>
          <div className="current-role-copy">
            <strong>Jerry</strong>
            <span>Supports: Acceleration · Crossing</span>
            <span>Limits: Ball control · 6/10 key skills rated</span>
          </div>
          <div className="current-score">69<small>/100</small></div>
        </div>
      </div>
      <div className="current-divider" />
    </section>
  );
}

function SuggestedExpandedFit() {
  return (
    <section className="fit-section">
      <PositionFitHeader expanded />
      <div className="fit-expanded">
        <div className="fit-summary-row">
          <div>
            <div className="eyebrow">Top role matches</div>
            <div className="fit-formation">4-3-3 · Flat</div>
          </div>
          <div className="coverage-badge">
            <span className="coverage-value">68%</span>
            <span className="coverage-label">skill coverage</span>
          </div>
        </div>

        <div className="fit-progress-row">
          <div className="fit-progress-track">
            <span />
          </div>
          <span className="fit-progress-copy">7 of 11 roles matched</span>
          <button className="help-button" aria-label="About position fit">
            <HelpCircle size={15} />
          </button>
        </div>

        <div className="role-list">
          {roleFits.map((item) => (
            <article className="role-item" key={item.code}>
              <div className="role-code">{item.code}</div>
              <div className="role-content">
                <div className="role-name">{item.name}</div>
                <div className="role-supports">Supports: {item.supports}</div>
                <div className="role-limits">Limits: {item.limit}</div>
              </div>
              <div className="role-score" aria-label={`${item.score} out of 100`}>
                <strong>{item.score}</strong>
                <span>/100</span>
              </div>
            </article>
          ))}
        </div>

        <div className="other-options">
          <span>Other roster options</span>
          <span className="other-count">3</span>
          <ChevronDown size={15} />
        </div>
      </div>
    </section>
  );
}

function PlayerRow({
  number,
  name,
  position,
  foot,
}: (typeof roster)[number]) {
  return (
    <div className="player-row">
      <div className="player-number">#{number}</div>
      <div className="player-copy">
        <div className="player-name">{name}</div>
        <div className="player-meta">{position}{foot ? ` · ${foot}` : ""}</div>
      </div>
      <BarChart3 size={15} className="player-rating-icon" />
      <ChevronDown size={17} className="player-chevron" />
    </div>
  );
}

function BottomNavigation() {
  return (
    <nav className="bottom-nav">
      <div><BarChart3 /><span>Stats</span></div>
      <div><Flag /><span>Teams</span></div>
      <div className="nav-active"><Users /><span>Roster</span></div>
      <div><LayoutGrid /><span>Lineup</span></div>
      <div><Clipboard /><span>Matches</span></div>
    </nav>
  );
}

export function RosterPreview({ mode }: { mode: PreviewMode }) {
  const isExpanded = mode !== "current-closed";
  const isCurrent = mode === "current-open";
  return (
    <main className="pc-screen">
      <div className="pc-scroll">
        <header className="page-header">
          <div>
            <div className="brand-kicker">Pitch Control</div>
            <h1>Roster</h1>
          </div>
          <div className="header-actions">
            <div className="add-player"><Plus size={17} /><span>Add player</span></div>
            <Settings size={21} className="settings-icon" />
          </div>
        </header>

        <TeamPicker />

        <div className="toolbar">
          <ToolButton icon={Search} label="Search" />
          <ToolButton icon={Layers3} label="Sort" />
          <ToolButton icon={Eye} label="Display" />
        </div>

        {isCurrent ? <CurrentExpandedFit /> : isExpanded ? <SuggestedExpandedFit /> : <CurrentCollapsedFit />}

        <div className="roster-list">
          {roster.map((player) => <PlayerRow key={player.name} {...player} />)}
        </div>
      </div>
      <BottomNavigation />
    </main>
  );
}
