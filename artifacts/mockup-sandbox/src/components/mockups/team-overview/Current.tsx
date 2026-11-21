import {
  CalendarDays,
  ChevronRight,
  Clipboard,
  Users,
} from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

export function Current() {
  return (
    <TeamOverviewFrame>
      <section className="team-overview-card team-overview-current">
        <div className="team-overview-card-heading">
          <span className="team-overview-eyebrow">Team overview</span>
          <div className="team-overview-detail-button">
            <ChevronRight size={13} />
            <span>Details</span>
          </div>
        </div>
        <h2 className="team-overview-name">Northstar U12 Blue</h2>
        <div className="team-overview-season">
          <CalendarDays size={13} />
          <span>NSC · Fall 2026</span>
        </div>
        <div className="team-overview-stats">
          <div className="team-overview-stat">
            <div className="team-overview-stat-label"><Users size={13} /><span>Roster</span></div>
            <div className="team-overview-stat-value">14</div>
            <div className="team-overview-stat-note">4 seasons</div>
          </div>
          <div className="team-overview-divider" />
          <div className="team-overview-stat">
            <div className="team-overview-stat-label"><Clipboard size={13} /><span>Matches</span></div>
            <div className="team-overview-stat-value">4</div>
            <div className="team-overview-stat-note">3 played · 1 scheduled</div>
          </div>
        </div>
      </section>
    </TeamOverviewFrame>
  );
}
