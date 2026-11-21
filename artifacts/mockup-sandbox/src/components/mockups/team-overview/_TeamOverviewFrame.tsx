import type { ReactNode } from "react";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  Clipboard,
  Flag,
  Folder,
  LayoutGrid,
  Plus,
  Settings,
  Users,
} from "lucide-react";

export function TeamOverviewFrame({ children }: { children: ReactNode }) {
  return (
    <main className="team-overview-screen">
      <div className="team-overview-scroll">
        <header className="team-page-header">
          <div>
            <div className="team-page-kicker">Pitch Control</div>
            <h1 className="team-page-title">Teams</h1>
          </div>
          <div className="team-header-actions">
            <div className="team-add-button"><Plus size={18} /><span>Add team</span></div>
            <Settings size={21} className="team-settings-icon" />
          </div>
        </header>

        <div className="team-context-row">
          <div className="team-context-button">
            <Folder size={16} />
            <span>NSC · N12B · Fall 2026</span>
            <ChevronDown size={15} />
          </div>
          <div className="team-stats-button"><BarChart3 size={17} /></div>
        </div>

        <div className="team-overview-tools">
          <div className="team-overview-tool"><BriefcaseBusiness size={15} /><span>Club</span><ChevronDown size={14} /></div>
          <div className="team-overview-tool"><Flag size={15} /><span>Team</span><ChevronDown size={14} /></div>
          <div className="team-overview-tool"><CalendarDays size={15} /><span>Season</span><ChevronDown size={14} /></div>
        </div>

        {children}
      </div>

      <nav className="team-bottom-nav">
        <div><BarChart3 /><span>Stats</span></div>
        <div className="team-nav-active"><Flag /><span>Teams</span></div>
        <div><Users /><span>Roster</span></div>
        <div><LayoutGrid /><span>Lineup</span></div>
        <div><Clipboard /><span>Matches</span></div>
      </nav>
    </main>
  );
}
