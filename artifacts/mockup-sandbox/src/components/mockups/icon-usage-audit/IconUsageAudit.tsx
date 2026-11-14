import { useMemo, useState } from "react";

type AuditFilter = "all" | "changes" | "keep";

type IconName =
  | "sliders"
  | "settings"
  | "list"
  | "compass"
  | "grid"
  | "users"
  | "layout"
  | "git-commit"
  | "eye"
  | "calendar"
  | "map"
  | "archive"
  | "user"
  | "check-circle"
  | "x"
  | "plus"
  | "edit-2"
  | "trash-2"
  | "briefcase"
  | "shuffle"
  | "layers"
  | "activity"
  | "shield"
  | "flag"
  | "home"
  | "award"
  | "play-circle"
  | "clipboard"
  | "clock"
  | "folder";

const ICON_CODES: Record<IconName, number> = {
  sliders: 61920,
  settings: 61907,
  list: 61841,
  compass: 61766,
  grid: 61821,
  users: 61962,
  layout: 61836,
  "git-commit": 61815,
  eye: 61795,
  calendar: 61735,
  map: 61847,
  archive: 61707,
  user: 61957,
  "check-circle": 61740,
  x: 61974,
  plus: 61888,
  "edit-2": 61792,
  "trash-2": 61942,
  briefcase: 61734,
  shuffle: 61914,
  layers: 61835,
  activity: 61696,
  shield: 61910,
  flag: 61807,
  home: 61828,
  award: 61721,
  "play-circle": 61887,
  clipboard: 61752,
  clock: 61753,
  folder: 61808,
};

function Glyph({
  name,
  size = 18,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <span className={`audit-glyph ${className}`} style={{ fontSize: size }} aria-hidden="true">
      {String.fromCharCode(ICON_CODES[name])}
    </span>
  );
}

type Finding = {
  title: string;
  subtitle: string;
  tone: "priority" | "review";
  items: {
    label: string;
    screen: string;
    current: IconName;
    replacement?: IconName;
    reason: string;
  }[];
};

const FINDINGS: Finding[] = [
  {
    title: "Sliders is carrying too many meanings",
    subtitle: "One control icon currently spans six unrelated menu items.",
    tone: "priority",
    items: [
      { label: "Adjust", screen: "Lineup", current: "sliders", reason: "Keep: the icon directly signals tuning lineup controls." },
      { label: "Sort", screen: "Roster", current: "sliders", replacement: "layers", reason: "Layers reads like an ordered stack, matching the sorting role." },
      { label: "Analysis", screen: "Suggestions", current: "sliders", replacement: "compass", reason: "Compass suggests analysis without repeating the Events activity icon." },
      { label: "Layout", screen: "Settings", current: "sliders", replacement: "grid", reason: "A grid is a clearer cue for screen and control layout." },
      { label: "Team", screen: "Settings", current: "sliders", replacement: "settings", reason: "Reserve settings for the team configuration section." },
      { label: "Settings", screen: "Teams", current: "sliders", replacement: "settings", reason: "Use the settings symbol for team-specific settings." },
    ],
  },
  {
    title: "Users blurs lineup structure with people",
    subtitle: "The people icon already has several people-and-selection roles.",
    tone: "review",
    items: [
      { label: "Lineup", screen: "Match", current: "users", replacement: "layout", reason: "Match Lineup now matches the Lineup tab icon." },
      { label: "Roster, Players, Team settings", screen: "Across the app", current: "users", reason: "Keep users for people and team selectors." },
      { label: "Team / player selectors", screen: "Across the app", current: "users", reason: "Keep users where the action is choosing people or a team." },
    ],
  },
  {
    title: "Map is doing double duty",
    subtitle: "Keep the geographic cue for actual venue maps.",
    tone: "review",
    items: [
      { label: "Formation", screen: "Match Lineup Planner", current: "map", replacement: "git-commit", reason: "Match the app’s Formation menu and distinguish a shape from a place." },
      { label: "Map / address", screen: "Team Venue", current: "map", reason: "Keep map for actual maps and venues." },
    ],
  },
  {
    title: "Club, match, and event cues need distinct meanings",
    subtitle: "Use organization, match, and turnover symbols consistently.",
    tone: "review",
    items: [
      { label: "Club & Season", screen: "Teams", current: "layers", replacement: "briefcase", reason: "Briefcase gives the club-and-season menu its own organization cue." },
      { label: "Matches count", screen: "Team overview", current: "calendar", replacement: "activity", reason: "Activity distinguishes the match total from the Season calendar." },
      { label: "Interception", screen: "Match buttons and event log", current: "shield", replacement: "shuffle", reason: "A possession-change cue separates interceptions from goalkeeper saves." },
    ],
  },
];

const INTENTIONAL: { icon: IconName | "chevrons"; label: string; usage: string }[] = [
  { icon: "eye", label: "Display", usage: "Across screens" },
  { icon: "calendar", label: "Date selection", usage: "Match, season, and date selection" },
  { icon: "git-commit", label: "Formation / Lineup", usage: "Across formation and lineup menus" },
  { icon: "user", label: "One person", usage: "Profile or contact" },
  { icon: "check-circle", label: "Selected", usage: "Selected records" },
  { icon: "x", label: "Close", usage: "Dismiss or close" },
  { icon: "plus", label: "Add", usage: "Create or add" },
  { icon: "edit-2", label: "Edit", usage: "Edit an existing item" },
  { icon: "trash-2", label: "Delete", usage: "Delete an item" },
  { icon: "chevrons", label: "Disclosure", usage: "Expandable content" },
  { icon: "archive", label: "Data & backups", usage: "Settings and roster shortcuts" },
];

const NAV_ICON_OPTIONS: {
  label: string;
  current: IconName;
  options: { icon: IconName; label: string; meaning: string }[];
}[] = [
  {
    label: "Teams",
    current: "folder",
    options: [
      { icon: "flag", label: "Flag", meaning: "Club identity" },
      { icon: "shield", label: "Shield", meaning: "Team crest" },
      { icon: "home", label: "Home", meaning: "Team hub" },
      { icon: "award", label: "Award", meaning: "Team achievement" },
    ],
  },
  {
    label: "Matches",
    current: "calendar",
    options: [
      { icon: "play-circle", label: "Play", meaning: "Live match" },
      { icon: "activity", label: "Activity", meaning: "Match action" },
      { icon: "clipboard", label: "Clipboard", meaning: "Match record" },
      { icon: "clock", label: "Clock", meaning: "Match time" },
    ],
  },
];

function IconChip({ name, quiet = false }: { name: IconName; quiet?: boolean }) {
  return (
    <span className={`icon-chip${quiet ? " icon-chip-quiet" : ""}`}>
      <Glyph name={name} size={19} />
      <span>{name}</span>
    </span>
  );
}

function FindingCard({ finding, index, filter }: { finding: Finding; index: number; filter: AuditFilter }) {
  const items = filter === "changes"
    ? finding.items.filter((item) => item.replacement)
    : filter === "keep"
      ? finding.items.filter((item) => !item.replacement)
      : finding.items;
  const changeCount = finding.items.filter((item) => item.replacement).length;
  const hasChanges = items.some((item) => item.replacement);
  return (
    <section className="finding-card" aria-labelledby={`finding-title-${index}`}>
      <div className="finding-heading">
        <div className={`finding-number${finding.tone === "priority" ? " number-priority" : ""}`}>
          {String(index + 1).padStart(2, "0")}
        </div>
        <div className="finding-title-copy">
          <div className="finding-kicker">{finding.tone === "priority" ? "HIGH-PRIORITY OVERLOAD" : "REUSE REVIEW"}</div>
          <h2 id={`finding-title-${index}`}>{finding.title}</h2>
          <p>{finding.subtitle}</p>
        </div>
        {hasChanges ? <span className="change-count">{changeCount} {changeCount === 1 ? "change" : "changes"}</span> : null}
      </div>
      <div className="instance-list">
        {items.map((item) => (
          <div className="instance-row" key={`${item.screen}-${item.label}`}>
            <div className="instance-label">
              <strong>{item.label}</strong>
              <span>{item.screen}</span>
            </div>
            <div className="icon-comparison">
              <div className="comparison-icon">
                <IconChip name={item.current} quiet={!item.replacement} />
              </div>
              {item.replacement ? (
                <>
                  <span className="arrow" aria-hidden="true">→</span>
                  <div className="comparison-icon recommended">
                    <IconChip name={item.replacement} />
                  </div>
                </>
              ) : (
                <span className="keep-pill">KEEP</span>
              )}
            </div>
            <p className="reason">{item.reason}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function IconUsageAudit() {
  const [filter, setFilter] = useState<AuditFilter>("all");
  const visibleFindings = useMemo(() => {
    if (filter === "all") return FINDINGS;
    if (filter === "changes") {
      return FINDINGS.filter((finding) => finding.items.some((item) => item.replacement));
    }
    return FINDINGS.filter((finding) => finding.items.some((item) => !item.replacement));
  }, [filter]);

  return (
    <main className="audit-shell">
      <style>{`
        @font-face {
          font-family: "Pitch Feather";
          src: url("/__mockup/fonts/Feather.ttf") format("truetype");
          font-style: normal;
          font-weight: 400;
          font-display: block;
        }
        .audit-shell {
          --ink: #18302b;
          --muted: #667871;
          --paper: #f4f5ed;
          --surface: #fffef9;
          --line: #e2e6dc;
          --field: #dce8dc;
          --deep: #245c4e;
          --accent: #c9583d;
          --soft-accent: #f9e8df;
          box-sizing: border-box;
          min-height: 100%;
          padding: 25px 26px 30px;
          color: var(--ink);
          background:
            radial-gradient(ellipse at 89% 3%, rgba(216, 229, 211, .66), transparent 33%),
            var(--paper);
          font-family: "Avenir Next", "Trebuchet MS", sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .audit-shell * { box-sizing: border-box; }
        .audit-glyph { display: inline-flex; align-items: center; justify-content: center; font-family: "Pitch Feather"; font-weight: 400; line-height: 1; }
        .audit-topline { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:18px; }
        .brand-mark { display:flex; align-items:center; gap:9px; color:var(--deep); font-size:10px; font-weight:800; letter-spacing:.14em; text-transform:uppercase; }
        .brand-mark span:last-child { color:#73837b; font-weight:700; }
        .offline-tag { display:flex; align-items:center; gap:7px; padding:6px 9px; border:1px solid #d8e2d5; border-radius:999px; color:#496653; background:#eef4e9; font:700 9px/1 "SFMono-Regular", Consolas, monospace; letter-spacing:.08em; text-transform:uppercase; }
        .offline-dot { width:6px; height:6px; border-radius:50%; background:#5d946b; }
        .hero { display:flex; align-items:flex-end; justify-content:space-between; gap:18px; padding-bottom:20px; border-bottom:1px solid #d8dfd4; }
        .eyebrow { margin:0 0 7px; color:var(--accent); font:800 9px/1.2 "SFMono-Regular", Consolas, monospace; letter-spacing:.16em; text-transform:uppercase; }
        .hero h1 { margin:0; font-family:Georgia, "Times New Roman", serif; font-weight:500; font-size:32px; line-height:1.04; letter-spacing:-.035em; }
        .hero-note { max-width:225px; margin:0 0 2px; color:var(--muted); font-size:11px; line-height:1.55; }
        .summary-strip { display:flex; align-items:stretch; gap:8px; padding:13px 0 16px; }
        .summary-item { flex:1; display:flex; align-items:center; gap:9px; min-width:0; padding:9px 10px; border:1px solid var(--line); border-radius:9px; background:rgba(255,254,249,.72); }
        .summary-value { color:var(--deep); font:700 19px/1 "SFMono-Regular", Consolas, monospace; letter-spacing:-.05em; }
        .summary-label { color:#61716b; font-size:9px; line-height:1.35; font-weight:700; }
        .audit-toolbar { display:flex; align-items:center; justify-content:space-between; gap:10px; margin:0 0 10px; }
        .section-label { display:flex; align-items:center; gap:8px; color:#54665e; font:800 9px/1 "SFMono-Regular", Consolas, monospace; letter-spacing:.12em; text-transform:uppercase; }
        .section-label::before { content:""; width:15px; height:2px; background:var(--accent); }
        .filter-group { display:flex; gap:3px; padding:3px; border:1px solid #dfe4da; border-radius:8px; background:#ecefe7; }
        .filter-button { border:0; border-radius:5px; padding:6px 9px; color:#69766f; background:transparent; font:700 9px/1 "Avenir Next", "Trebuchet MS", sans-serif; cursor:pointer; transition:background .16s ease, color .16s ease, transform .16s ease; }
        .filter-button:hover { transform:translateY(-1px); }
        .filter-button[aria-pressed="true"] { color:#fffef9; background:var(--deep); }
        .finding-stack { display:grid; gap:9px; }
        .finding-card { overflow:hidden; border:1px solid var(--line); border-radius:11px; background:var(--surface); box-shadow:0 2px 7px rgba(29,57,46,.025); }
        .finding-heading { display:flex; align-items:center; gap:11px; padding:11px 12px 10px; border-bottom:1px solid #edf0e9; }
        .finding-number { flex:0 0 29px; display:grid; place-items:center; width:29px; height:29px; border-radius:8px; color:#557064; background:#e9f0e7; font:700 10px/1 "SFMono-Regular", Consolas, monospace; }
        .number-priority { color:#a84734; background:var(--soft-accent); }
        .finding-title-copy { min-width:0; flex:1; }
        .finding-kicker { margin-bottom:4px; color:#7b8980; font:700 8px/1 "SFMono-Regular", Consolas, monospace; letter-spacing:.11em; }
        .finding-heading h2 { margin:0; font-family:Georgia, "Times New Roman", serif; font-size:16px; line-height:1.08; font-weight:600; letter-spacing:-.02em; }
        .finding-heading p { margin:4px 0 0; color:var(--muted); font-size:9px; line-height:1.35; }
        .change-count { padding:5px 7px; border-radius:5px; color:#a84734; background:#f9ebe5; font:700 8px/1 "SFMono-Regular", Consolas, monospace; white-space:nowrap; }
        .instance-list { padding:0 12px; }
        .instance-row { display:grid; grid-template-columns:minmax(130px, 1fr) 198px minmax(145px, 1.25fr); align-items:center; gap:10px; min-height:43px; padding:6px 0; border-bottom:1px solid #f0f1ec; }
        .instance-row:last-child { border-bottom:0; }
        .instance-label { display:flex; flex-direction:column; gap:3px; min-width:0; }
        .instance-label strong { overflow:hidden; color:#2b4139; font-size:10px; line-height:1.2; text-overflow:ellipsis; white-space:nowrap; }
        .instance-label span { color:#8a968e; font-size:8px; line-height:1.2; }
        .icon-comparison { display:flex; align-items:center; gap:6px; }
        .comparison-icon { display:flex; align-items:center; min-width:71px; }
        .recommended { position:relative; }
        .icon-chip { display:inline-flex; align-items:center; gap:6px; color:#245c4e; }
        .icon-chip > span:last-child { color:#51645b; font:700 8px/1 "SFMono-Regular", Consolas, monospace; }
        .icon-chip-quiet { color:#76857c; }
        .icon-chip-quiet > span:last-child { color:#77847c; }
        .arrow { color:#bdc5bc; font-size:14px; }
        .keep-pill { padding:4px 6px; border:1px solid #dce8dc; border-radius:4px; color:#56725f; background:#f2f7ef; font:700 7px/1 "SFMono-Regular", Consolas, monospace; letter-spacing:.08em; }
        .reason { margin:0; color:#66756d; font-size:9px; line-height:1.4; }
        .empty-filter { padding:18px; border:1px dashed #d4ddd2; border-radius:10px; color:var(--muted); text-align:center; font-size:11px; }
        .nav-options-section { margin-top:14px; }
        .nav-options-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:10px; margin-bottom:8px; }
        .nav-options-heading h2 { margin:0; font-family:Georgia, "Times New Roman", serif; font-size:17px; font-weight:600; letter-spacing:-.02em; }
        .nav-options-heading p { margin:0; color:var(--muted); font-size:9px; }
        .nav-options-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; }
        .nav-options-card { min-width:0; padding:10px; border:1px solid var(--line); border-radius:10px; background:var(--surface); }
        .nav-options-title { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
        .nav-options-title strong { color:#2b4139; font-size:11px; }
        .current-icon { display:inline-flex; align-items:center; gap:5px; color:#6d7b72; font-size:8px; }
        .current-icon .audit-glyph { font-size:14px; color:#718279; }
        .nav-option-list { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:5px; }
        .nav-option { min-width:0; min-height:54px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; padding:6px 3px; border:1px solid #e7ebe3; border-radius:7px; background:#f8f9f3; text-align:center; }
        .nav-option .audit-glyph { color:var(--deep); font-size:18px; }
        .nav-option strong { color:#40554b; font-size:8px; line-height:1.1; }
        .nav-option span:last-child { color:#87938a; font-size:7px; line-height:1.1; }
        .intentional-section { margin-top:14px; }
        .intentional-head { display:flex; align-items:flex-end; justify-content:space-between; gap:10px; margin-bottom:8px; }
        .intentional-head h2 { margin:0; font-family:Georgia, "Times New Roman", serif; font-size:17px; font-weight:600; letter-spacing:-.02em; }
        .intentional-head p { margin:0; color:var(--muted); font-size:9px; }
        .intentional-grid { display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:6px; }
        .intentional-item { min-width:0; min-height:54px; display:flex; align-items:center; gap:8px; padding:8px; border:1px solid var(--line); border-radius:8px; background:rgba(255,254,249,.83); }
        .intentional-icon { flex:0 0 27px; display:grid; place-items:center; width:27px; height:27px; border-radius:7px; color:#386958; background:#edf3e9; }
        .disclosure-glyph { font:700 16px/1 "SFMono-Regular", Consolas, monospace; letter-spacing:-.18em; transform:translateX(-1px); }
        .intentional-copy { min-width:0; }
        .intentional-copy strong { display:block; overflow:hidden; color:#34483f; font-size:9px; line-height:1.15; text-overflow:ellipsis; white-space:nowrap; }
        .intentional-copy span { display:block; margin-top:3px; overflow:hidden; color:#7b8980; font-size:7.5px; line-height:1.2; text-overflow:ellipsis; white-space:nowrap; }
        .audit-footer { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:14px; padding-top:9px; border-top:1px solid #dce2d8; color:#819087; font:700 8px/1.3 "SFMono-Regular", Consolas, monospace; letter-spacing:.03em; }
        .audit-footer strong { color:#60776a; }
        @media (max-width: 620px) {
          .audit-shell { padding:18px 14px 22px; }
          .hero { align-items:flex-start; flex-direction:column; gap:9px; }
          .hero h1 { font-size:29px; }
          .hero-note { max-width:100%; }
          .summary-strip { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:6px; }
          .summary-item { align-items:flex-start; flex-direction:column; gap:5px; padding:8px; }
          .audit-toolbar { align-items:flex-start; flex-direction:column; }
          .instance-row { grid-template-columns:minmax(0, 1fr) auto; gap:5px 8px; padding:9px 0; }
          .icon-comparison { justify-content:flex-end; }
          .comparison-icon { min-width:65px; }
          .reason { grid-column:1 / -1; padding-left:1px; }
          .finding-heading { padding:10px; }
          .finding-heading h2 { font-size:15px; }
          .instance-list { padding:0 10px; }
          .nav-options-heading { align-items:flex-start; flex-direction:column; gap:4px; }
          .nav-options-grid { grid-template-columns:1fr; }
          .nav-option-list { grid-template-columns:repeat(4, minmax(0, 1fr)); }
          .intentional-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
          .intentional-head { align-items:flex-start; flex-direction:column; gap:4px; }
          .audit-footer { align-items:flex-start; flex-direction:column; }
        }
        @media (prefers-reduced-motion: reduce) {
          .filter-button { transition:none; }
        }
      `}</style>

      <header>
        <div className="audit-topline">
          <div className="brand-mark">
            <Glyph name="git-commit" size={15} />
            <span>Pitch Control</span>
            <span>/ interface review</span>
          </div>
          <div className="offline-tag"><i className="offline-dot" /> offline audit</div>
        </div>
        <div className="hero">
          <div>
            <p className="eyebrow">Icon system · reuse audit</p>
            <h1>One icon, one clear job.</h1>
          </div>
          <p className="hero-note">A focused pass on reused menu icons—what to distinguish, and what should stay consistent.</p>
        </div>
      </header>

      <div className="summary-strip" aria-label="Audit summary">
        <div className="summary-item"><strong className="summary-value">04</strong><span className="summary-label">reuse findings</span></div>
        <div className="summary-item"><strong className="summary-value">10</strong><span className="summary-label">suggested swaps</span></div>
        <div className="summary-item"><strong className="summary-value">11</strong><span className="summary-label">intentional repeats to keep</span></div>
      </div>

      <div className="audit-toolbar">
        <div className="section-label">Review findings <span>·</span> current → proposed</div>
        <div className="filter-group" role="group" aria-label="Filter findings">
          {([
            ["all", "All"],
            ["changes", "With changes"],
            ["keep", "Keep as-is"],
          ] as [AuditFilter, string][]).map(([value, label]) => (
            <button
              className="filter-button"
              type="button"
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="finding-stack">
        {visibleFindings.length ? visibleFindings.map((finding) => (
          <FindingCard key={finding.title} finding={finding} index={FINDINGS.indexOf(finding)} filter={filter} />
        )) : <div className="empty-filter">No findings in this view.</div>}
      </div>

      <section className="nav-options-section" aria-labelledby="nav-options-title">
        <div className="nav-options-heading">
          <h2 id="nav-options-title">Team and Match navigation icon options</h2>
          <p>Current icons shown beside alternatives</p>
        </div>
        <div className="nav-options-grid">
          {NAV_ICON_OPTIONS.map((group) => (
            <div className="nav-options-card" key={group.label}>
              <div className="nav-options-title">
                <strong>{group.label}</strong>
                <span className="current-icon">Current <Glyph name={group.current} /> {group.current}</span>
              </div>
              <div className="nav-option-list">
                {group.options.map((option) => (
                  <div className="nav-option" key={option.icon}>
                    <Glyph name={option.icon} />
                    <strong>{option.label}</strong>
                    <span>{option.meaning}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {filter !== "changes" ? (
        <section className="intentional-section">
          <div className="intentional-head">
            <h2>Repeated on purpose</h2>
            <p>These repeated meanings are consistent—leave them in place.</p>
          </div>
          <div className="intentional-grid">
            {INTENTIONAL.map((item) => (
              <div className="intentional-item" key={item.label}>
                <span className="intentional-icon">
                  {item.icon === "chevrons"
                    ? <span className="disclosure-glyph" aria-hidden="true">⌄⌃</span>
                    : <Glyph name={item.icon} size={17} />}
                </span>
                <span className="intentional-copy"><strong>{item.label}</strong><span>{item.usage}</span></span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <footer className="audit-footer">
        <span><strong>Pitch Control</strong> · approved icon assignments applied in the app</span>
        <span>REVIEW COPY / 01</span>
      </footer>
    </main>
  );
}
