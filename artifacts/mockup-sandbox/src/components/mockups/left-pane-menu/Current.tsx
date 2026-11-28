import { Activity, CalendarDays, Check, ChevronDown, Clock3, Eye, LayoutGrid, Plus, Shield, Target, Timer, Trophy } from "lucide-react";
import "./_group.css";
import "./Current.css";

const eventTypes = [
  { label: "Shot", icon: Target },
  { label: "Save", icon: Shield },
  { label: "Goal", icon: Trophy },
  { label: "Tackle", icon: Check },
];

export function Current() {
  return (
    <main className="current-screen">
      <header className="current-header">
        <div>
          <div className="current-kicker">PITCH CONTROL</div>
          <h1 className="current-title">Matches</h1>
        </div>
        <div className="current-actions">
          <button className="current-add"><Plus size={17} /> Add match</button>
          <button className="current-calendar" aria-label="Calendar"><CalendarDays size={18} /></button>
        </div>
      </header>

      <div className="current-context" aria-label="Selected team and match">
        <button><span>NSC</span><ChevronDown size={13} /></button>
        <span>›</span>
        <button><span>N12B</span><ChevronDown size={13} /></button>
        <span>›</span>
        <button><span>Fall 2026</span><ChevronDown size={13} /></button>
        <span>›</span>
        <button><span>Match 4 · East Ridge FC</span><ChevronDown size={13} /></button>
      </div>

      <div className="current-content">
        <section className="current-rail" aria-label="Current left pane controls">
          <div className="current-menu-row">
            <button className="current-menu-button"><LayoutGrid size={14} /><span>Lineup</span><ChevronDown className="current-chevron" size={14} /></button>
            <button className="current-menu-button is-selected" aria-expanded="true"><Activity size={14} /><span>Events</span><ChevronDown className="current-chevron" size={14} /></button>
            <button className="current-menu-button"><Eye size={14} /><span>Display</span><ChevronDown className="current-chevron" size={14} /></button>
          </div>

          <div className="current-menu-panel">
            <div className="current-heading"><span>Quick events</span><span>Tap to record</span></div>
            <div className="current-event-list">
              {eventTypes.map(({ label, icon: Icon }) => (
                <button className="current-event-button" key={label}>
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="current-match" aria-label="Match event workspace">
          <div className="current-match-title">
            <h2>Track Events</h2>
            <span>Match 4 · Scheduled</span>
          </div>
          <div className="current-score-row">
            <div className="current-team-score"><span>THEM</span><strong>0</strong></div>
            <div className="current-clock">
              <strong>0:00</strong>
              <span className="current-status"><Clock3 size={12} /> NOT STARTED</span>
            </div>
            <div className="current-team-score"><span>US</span><strong>0</strong></div>
          </div>
          <div className="current-progress" />
          <div className="current-stats">
            <div className="current-stat"><strong>0</strong><span>Saves</span></div>
            <div className="current-stat"><strong>0</strong><span>Shots</span></div>
            <div className="current-stat"><strong>—</strong><span>Turnovers lost</span></div>
          </div>
          <div className="current-actions-row">
            <button className="current-secondary"><Timer size={15} /> Period break</button>
            <button className="current-secondary"><Clock3 size={15} /> Start match</button>
          </div>
        </section>
      </div>
    </main>
  );
}
