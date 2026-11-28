import { useEffect, useState } from "react";
import {
  Activity, CalendarDays, Check, ChevronDown, ChevronRight,
  Clock3, Eye, LayoutGrid, Pause, Play, Plus, Shield, Target,
  Trophy, Users, X,
} from "lucide-react";
import "./_group.css";
import "./ProgressiveRail.css";

type MenuKey = "lineup" | "events" | "display";
type EventRecord = { id: number; label: string; minute: string };

const menuItems: { id: MenuKey; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "lineup", label: "Lineup", Icon: LayoutGrid },
  { id: "events", label: "Events", Icon: Activity },
  { id: "display", label: "Display", Icon: Eye },
];

const starters = ["Mia Chen", "Sofia Patel", "Ava Brooks", "Nora Williams", "Lucy Martin", "Emma Davis", "Isla Thompson"];

export function ProgressiveRail() {
  const [active, setActive] = useState<MenuKey | null>("events");
  const [formation, setFormation] = useState("4–3–3");
  const [showStats, setShowStats] = useState(true);
  const [compactScore, setCompactScore] = useState(false);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  const recordEvent = (label: string) => {
    setEvents((items) => [{ id: Date.now(), label, minute: running ? `${Math.max(1, Math.floor(elapsed / 60))}′` : "Now" }, ...items]);
    setNotice(`${label} added to match`);
    window.setTimeout(() => setNotice(""), 1800);
  };

  return (
    <main className="pr-page">
      <header className="pr-header">
        <div className="pr-brandline"><span className="pr-mark"><Activity size={15} /></span><span>PITCH CONTROL</span><span className="pr-brand-divider" /> <span className="pr-season">NORTHSIDE · FALL 2026</span></div>
        <div className="pr-header-main">
          <div><div className="pr-eyebrow">MATCH DAY / SATURDAY, OCT 17</div><h1>East Ridge FC <span>vs</span> Northside 12B</h1></div>
          <div className="pr-head-actions"><button className="pr-quiet-button" aria-label="Match calendar"><CalendarDays size={16} /></button><button className="pr-share"><Users size={15} /> Team view</button></div>
        </div>
        <nav className="pr-breadcrumb" aria-label="Match context">
          <button>Northside Club <ChevronDown size={12} /></button><ChevronRight size={13} /><button>U12 Blue <ChevronDown size={12} /></button><ChevronRight size={13} /><button>Fall 2026 <ChevronDown size={12} /></button><ChevronRight size={13} /><span>Match 4</span>
        </nav>
      </header>

      <section className="pr-workspace">
        <aside className={`pr-control-shell ${active ? "is-open" : "is-collapsed"}`} aria-label="Match controls">
          <div className="pr-icon-rail">
            <div className="pr-rail-label">MATCH TOOLS</div>
            {menuItems.map(({ id, label, Icon }) => (
              <button key={id} className={`pr-rail-button ${active === id ? "is-active" : ""}`} aria-label={label} aria-expanded={active === id} onClick={() => setActive(active === id ? null : id)}>
                <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              </button>
            ))}
            <div className="pr-rail-bottom"><span className="pr-live-dot" /><span>Saved</span></div>
          </div>
          {active && <div className="pr-options">
            <div className="pr-options-title"><div><span className="pr-panel-kicker">MATCH CONTROLS</span><h2>{active === "lineup" ? "Lineup" : active === "events" ? "Events" : "Display"}</h2></div><button className="pr-close" aria-label="Close controls" onClick={() => setActive(null)}><X size={16} /></button></div>
            {active === "lineup" && <div className="pr-options-content">
              <div className="pr-section-label">FORMATION <span>7 ON FIELD</span></div>
              <div className="pr-choice-row">{["3–2–1", "2–3–1", "4–3–3"].map((choice) => <button key={choice} className={`pr-choice ${formation === choice ? "selected" : ""}`} onClick={() => setFormation(choice)}>{choice}</button>)}</div>
              <div className="pr-subhead"><span>Starting lineup</span><button onClick={() => setNotice("Lineup editor opened")}>Edit</button></div>
              <div className="pr-player-list">{starters.map((name, index) => <div className="pr-player" key={name}><span className="pr-player-number">{[1, 4, 7, 9, 10, 12, 18][index]}</span><span>{name}</span><Check size={14} /></div>)}</div>
              <button className="pr-outline-action" onClick={() => setNotice("Bench list opened")}><Plus size={14} /> Manage bench</button>
            </div>}
            {active === "events" && <div className="pr-options-content">
              <div className="pr-section-label">QUICK EVENTS <span>TAP TO RECORD</span></div>
              <div className="pr-event-buttons">
                {[{ label: "Shot", Icon: Target }, { label: "Save", Icon: Shield }, { label: "Goal", Icon: Trophy }, { label: "Tackle", Icon: Check }].map(({ label, Icon }) => <button key={label} className="pr-event-button" onClick={() => recordEvent(label)}><Icon size={16} /><span>{label}</span><Plus size={13} className="pr-event-plus" /></button>)}
              </div>
              <div className="pr-subhead pr-log-heading"><span>Recent events</span><span>{events.length ? `${events.length} recorded` : "No events yet"}</span></div>
              {events.length ? <div className="pr-log">{events.slice(0, 4).map((event) => <div className="pr-log-row" key={event.id}><span className="pr-log-dot" /><span>{event.label}</span><time>{event.minute}</time></div>)}</div> : <div className="pr-empty-log">Events you record will appear here.</div>}
            </div>}
            {active === "display" && <div className="pr-options-content">
              <div className="pr-section-label">SCOREBOARD</div>
              <div className="pr-display-card"><div><strong>Compact score</strong><span>Use less space in the match view</span></div><button role="switch" aria-checked={compactScore} className={`pr-switch ${compactScore ? "on" : ""}`} onClick={() => setCompactScore(!compactScore)}><span /></button></div>
              <div className="pr-display-card"><div><strong>Quick stats</strong><span>Show team totals under the score</span></div><button role="switch" aria-checked={showStats} className={`pr-switch ${showStats ? "on" : ""}`} onClick={() => setShowStats(!showStats)}><span /></button></div>
              <div className="pr-section-label pr-display-label">MATCH VIEW</div>
              <button className="pr-display-option selected"><span className="pr-radio" /> Coach view <span className="pr-option-note">Score, clock & events</span></button>
              <button className="pr-display-option" onClick={() => setNotice("Team view selected")}><span className="pr-radio" /> Team view <span className="pr-option-note">Scoreboard only</span></button>
            </div>}
          </div>}
        </aside>

        <div className="pr-main">
          <div className="pr-matchbar"><div><div className="pr-match-kicker"><span className="pr-match-status"><span /> {running ? "IN PROGRESS" : "SCHEDULED"}</span><span>FIELD 2 · MATCH 4</span></div><h2>Saturday match</h2></div><button className="pr-more">•••</button></div>
          <div className={`pr-scoreboard ${compactScore ? "compact" : ""}`}>
            <div className="pr-score-team home"><span className="pr-team-badge">NS</span><div><strong>Northside 12B</strong><small>HOME</small></div></div>
            <div className="pr-score-center"><div className="pr-score-numbers"><strong>2</strong><i>—</i><strong>1</strong></div><div className="pr-clock"><Clock3 size={13} /><span>{running ? `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}` : "00:00"}</span><span className="pr-half">1ST HALF</span></div></div>
            <div className="pr-score-team away"><div><strong>East Ridge FC</strong><small>AWAY</small></div><span className="pr-team-badge away-badge">ER</span></div>
          </div>
          <div className="pr-period-track"><div className="pr-track-fill" style={{ width: running ? `${Math.min(65, elapsed / 60)}%` : "38%" }} /><span>1st half</span><span>Half time</span><span>2nd half</span></div>
          {showStats && <div className="pr-stat-strip"><div><span>SHOTS</span><strong>6 <i>–</i> 3</strong></div><div><span>SAVES</span><strong>2 <i>–</i> 4</strong></div><div><span>POSSESSION</span><strong>58% <i>–</i> 42%</strong></div><div className="pr-stat-live"><span>LAST EVENT</span><strong>{events[0]?.label ?? "Mia Chen · Goal"}</strong></div></div>}
          <div className="pr-bottom-grid">
            <section className="pr-card pr-roster">
              <div className="pr-card-heading"><div><span className="pr-panel-kicker">ON THE PITCH</span><h3>Lineup <span>· {formation}</span></h3></div><button onClick={() => setActive("lineup")}>View all <ChevronRight size={14} /></button></div>
              <div className="pr-roster-list">{starters.slice(0, 5).map((name, index) => <div className="pr-roster-row" key={name}><span className="pr-roster-num">{[1, 4, 7, 9, 10][index]}</span><span className={`pr-avatar avatar-${index}`}>{name.split(" ").map((part) => part[0]).join("")}</span><span className="pr-roster-name">{name}</span><span className="pr-player-position">{["GK", "DF", "MF", "FW", "MF"][index]}</span></div>)}</div>
              <button className="pr-substitution" onClick={() => setNotice("Substitution panel opened")}><Plus size={14} /> Make a substitution</button>
            </section>
            <section className="pr-card pr-timeline">
              <div className="pr-card-heading"><div><span className="pr-panel-kicker">MATCH FEED</span><h3>Timeline</h3></div><button onClick={() => setActive("events")}>Add event <Plus size={13} /></button></div>
              <div className="pr-timeline-list">
                <div className="pr-timeline-row"><span className="pr-time">32′</span><span className="pr-timeline-mark goal"><Trophy size={13} /></span><div><strong>Mia Chen</strong><span>Goal <i>· Northside 12B</i></span></div><b>2 – 1</b></div>
                <div className="pr-timeline-row"><span className="pr-time">18′</span><span className="pr-timeline-mark"><Activity size={13} /></span><div><strong>East Ridge FC</strong><span>Goal <i>· Away</i></span></div><b>1 – 1</b></div>
                <div className="pr-timeline-row"><span className="pr-time">11′</span><span className="pr-timeline-mark goal"><Trophy size={13} /></span><div><strong>Sofia Patel</strong><span>Goal <i>· Northside 12B</i></span></div><b>1 – 0</b></div>
                {events.slice(0, 2).map((event) => <div className="pr-timeline-row new-event" key={event.id}><span className="pr-time">{event.minute}</span><span className="pr-timeline-mark"><Activity size={13} /></span><div><strong>Northside 12B</strong><span>{event.label}</span></div><b>LIVE</b></div>)}
              </div>
            </section>
          </div>
          <div className="pr-match-actions"><div className="pr-save-state"><span className="pr-live-dot" /> All changes saved</div><div><button className="pr-break-button" onClick={() => { setRunning(false); setNotice("Period break started"); }}><Pause size={14} /> Period break</button><button className="pr-start-button" onClick={() => setRunning(!running)}>{running ? <Pause size={14} /> : <Play size={14} />} {running ? "Pause match" : "Start match"}</button></div></div>
        </div>
      </section>
      {notice && <div className="pr-toast" role="status">{notice}<button aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={13} /></button></div>}
    </main>
  );
}
