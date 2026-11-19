import type { ReactNode } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Crosshair,
  Eye,
  Flag,
  HelpCircle,
  LayoutGrid,
  Layers3,
  Plus,
  Search,
  Settings,
  Users,
} from "lucide-react";
import "./_group.css";
import "./_RankedPreviewFrame.css";

export const ALTERNATIVE_POSITIONS = [
  { rank: 1, code: "ST", name: "Striker", score: 77 },
  { rank: 2, code: "RW", name: "Right wing", score: 74 },
  { rank: 3, code: "CAM", name: "Attacking midfielder", score: 69 },
] as const;

export function RankedPreviewFrame({ children }: { children: ReactNode }) {
  return (
    <main className="ranked-preview-screen">
      <div className="ranked-preview-scroll">
        <header className="ranked-page-header">
          <div>
            <div className="ranked-brand">Pitch Control</div>
            <h1>Roster</h1>
          </div>
          <div className="ranked-header-actions">
            <button className="ranked-add-button" type="button">
              <Plus size={16} />
              Add player
            </button>
            <Settings className="ranked-settings-icon" size={20} />
          </div>
        </header>

        <div className="ranked-team-row">
          <div className="ranked-team-picker">
            <LayoutGrid size={15} />
            <span>CMFC · 14U · Fall 2026</span>
            <ChevronDown size={14} />
          </div>
          <div className="ranked-stats-shortcut" aria-label="Team stats">
            <BarChart3 size={17} />
          </div>
        </div>

        <div className="ranked-toolbar">
          <div className="ranked-tool-button"><Search size={14} />Search<ChevronDown size={13} /></div>
          <div className="ranked-tool-button"><Layers3 size={14} />Sort<ChevronDown size={13} /></div>
          <div className="ranked-tool-button"><Eye size={14} />Display<ChevronDown size={13} /></div>
        </div>

        <div className="ranked-position-header">
          <Crosshair size={17} />
          <div className="ranked-position-copy">
            <div className="ranked-position-title">Position Fit</div>
            <div className="ranked-position-summary">4-3-3 · Provisional</div>
          </div>
          <ChevronUp size={16} />
        </div>

        <section className="ranked-fit-card">
          <div className="ranked-fit-summary">
            <div className="ranked-fit-summary-copy">
              <span className="ranked-eyebrow">Top role match</span>
              <strong className="ranked-formation">4-3-3 · Flat</strong>
            </div>
            <div className="ranked-coverage">
              <strong>68%</strong>
              <span>skill coverage</span>
            </div>
          </div>

          <div className="ranked-assigned-role">
            <div className="ranked-role-code">LW</div>
            <div className="ranked-assigned-copy">
              <strong>Aaron · Assigned role</strong>
              <span>Supports: Dribbling · Acceleration</span>
            </div>
            <div className="ranked-assigned-score">79<small>/100</small></div>
          </div>

          <div className="ranked-alternative-heading">
            <strong>Other position fits</strong>
            <span>For Aaron</span>
          </div>

          {children}

          <p className="ranked-hint">
            <HelpCircle size={12} />
            Tap a fit to see its score details.
          </p>
        </section>

        <div className="ranked-roster-heading">Roster</div>
        <div className="ranked-roster-row">
          <span className="ranked-jersey">#9</span>
          <strong>Reece</strong>
          <BarChart3 size={15} />
          <ChevronDown size={15} />
        </div>
        <div className="ranked-roster-row">
          <span className="ranked-jersey">#25</span>
          <strong>Wyatt</strong>
          <BarChart3 size={15} />
          <ChevronDown size={15} />
        </div>
      </div>

      <nav className="ranked-bottom-nav">
        <div><BarChart3 /><span>Stats</span></div>
        <div><Flag /><span>Teams</span></div>
        <div className="active"><Users /><span>Roster</span></div>
        <div><LayoutGrid /><span>Lineup</span></div>
        <div><Clipboard /><span>Matches</span></div>
      </nav>
    </main>
  );
}
