import {
  CalendarDays,
  ChevronRight,
  Circle,
  ClipboardList,
  Shield,
  Users,
} from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

const players = [
  { name: "Ace", number: "01", mark: "A" },
  { name: "Bailey", number: "02", mark: "B" },
  { name: "Cam", number: "03", mark: "C" },
];

export function RosterFocus() {
  return (
    <TeamOverviewFrame>
      <div className="rf-content">
        <section className="rf-identity">
          <div className="rf-crest"><Shield size={18} strokeWidth={1.8} /></div>
          <div className="rf-team-copy">
            <div className="rf-eyebrow">Team overview</div>
            <h2>Northstar U12 Blue</h2>
            <div className="rf-context"><CalendarDays size={12} /><span>NSC · Fall 2026</span></div>
          </div>
          <div className="rf-season-count"><strong>4</strong><span>seasons</span></div>
        </section>

        <section className="rf-roster" aria-label="Roster preview">
          <header className="rf-roster-head">
            <div className="rf-section-title">
              <span className="rf-section-icon"><Users size={15} /></span>
              <div>
                <h3>Roster</h3>
                <p>Players on this team</p>
              </div>
            </div>
            <div className="rf-roster-total"><b>14</b><span>players</span></div>
          </header>
          <div className="rf-player-list">
            {players.map((player) => (
              <div className="rf-player" key={player.number}>
                <div className="rf-player-mark">{player.mark}</div>
                <span className="rf-player-name">{player.name}</span>
                <span className="rf-player-number">#{Number(player.number)}</span>
                <ChevronRight className="rf-player-chevron" size={15} />
              </div>
            ))}
          </div>
          <div className="rf-roster-foot">
            <span>Showing 3 of 14 players</span>
            <span className="rf-roster-line"><i /></span>
          </div>
        </section>

        <section className="rf-matches" aria-label="Match activity">
          <div className="rf-match-heading">
            <div className="rf-section-title">
              <span className="rf-match-icon"><ClipboardList size={15} /></span>
              <div><h3>Match activity</h3><p>Fall 2026 season</p></div>
            </div>
            <div className="rf-match-count"><b>4</b><span>matches</span></div>
          </div>
          <div className="rf-match-summary">
            <span><i className="rf-dot rf-dot-played" />3 played</span>
            <span><i className="rf-dot rf-dot-upcoming" />1 scheduled</span>
          </div>
          <div className="rf-opponents">
            <span className="rf-opponent rf-played">Cedar Valley United</span>
            <span className="rf-opponent rf-played">River Town SC</span>
            <span className="rf-opponent rf-played">Pine Hill FC</span>
            <span className="rf-opponent rf-scheduled"><Circle size={7} fill="currentColor" />East Ridge FC</span>
          </div>
        </section>
      </div>
      <style>{`
        .rf-content { display:flex; flex-direction:column; gap:12px; padding-top:3px; }
        .rf-identity { display:flex; align-items:center; gap:11px; padding:13px 13px; min-height:78px; border:1px solid var(--pc-border); border-radius:16px; background:linear-gradient(115deg,#21352a 0%,var(--pc-card) 66%); }
        .rf-crest { width:38px; height:38px; display:grid; place-items:center; flex:0 0 auto; border:1px solid #54745d; border-radius:12px; color:#a5d6ae; background:#2b4433; }
        .rf-team-copy { min-width:0; flex:1; }
        .rf-eyebrow { margin-bottom:3px; color:#a7b9aa; font-size:9px; font-weight:750; letter-spacing:.13em; text-transform:uppercase; }
        .rf-team-copy h2 { margin:0; overflow:hidden; color:var(--pc-foreground); font-size:16px; font-weight:760; letter-spacing:-.035em; line-height:19px; text-overflow:ellipsis; white-space:nowrap; }
        .rf-context { display:flex; align-items:center; gap:5px; margin-top:5px; color:var(--pc-muted-foreground); font-size:10px; line-height:12px; }
        .rf-context svg { color:var(--pc-primary); }
        .rf-season-count { display:flex; flex-direction:column; align-items:center; justify-content:center; min-width:44px; padding-left:10px; border-left:1px solid var(--pc-border); color:var(--pc-muted-foreground); }
        .rf-season-count strong { color:#dce9dc; font-size:17px; line-height:18px; font-variant-numeric:tabular-nums; }
        .rf-season-count span { margin-top:3px; font-size:9px; }
        .rf-roster, .rf-matches { border:1px solid var(--pc-border); border-radius:16px; background:var(--pc-card); }
        .rf-roster { padding:13px 13px 10px; }
        .rf-roster-head, .rf-match-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; }
        .rf-section-title { display:flex; align-items:center; gap:9px; min-width:0; }
        .rf-section-icon, .rf-match-icon { width:31px; height:31px; display:grid; flex:0 0 auto; place-items:center; border-radius:10px; color:#a3d5ad; background:#2a4031; }
        .rf-section-title h3 { margin:0; color:var(--pc-foreground); font-size:13px; font-weight:730; letter-spacing:-.015em; line-height:16px; }
        .rf-section-title p { margin:2px 0 0; color:var(--pc-muted-foreground); font-size:10px; line-height:13px; }
        .rf-roster-total, .rf-match-count { display:flex; align-items:baseline; gap:4px; color:var(--pc-muted-foreground); white-space:nowrap; }
        .rf-roster-total b { color:#dceddc; font-size:19px; line-height:1; font-variant-numeric:tabular-nums; }
        .rf-roster-total span, .rf-match-count span { font-size:10px; }
        .rf-player-list { margin-top:10px; border-top:1px solid #334439; }
        .rf-player { min-height:43px; display:flex; align-items:center; gap:10px; border-bottom:1px solid #334439; }
        .rf-player-mark { width:27px; height:27px; display:grid; place-items:center; flex:0 0 auto; border-radius:9px; color:#dce9dd; background:#314538; font-size:10px; font-weight:750; }
        .rf-player-name { flex:1; color:#e5ece4; font-size:12px; font-weight:650; }
        .rf-player-number { color:#b4c4b6; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:11px; font-variant-numeric:tabular-nums; }
        .rf-player-chevron { color:#77897b; }
        .rf-roster-foot { display:flex; align-items:center; gap:9px; padding-top:9px; color:#99aa9c; font-size:9px; }
        .rf-roster-line { height:3px; flex:1; overflow:hidden; border-radius:5px; background:#344538; }
        .rf-roster-line i { display:block; width:21.5%; height:100%; border-radius:5px; background:#85c596; }
        .rf-matches { padding:12px 13px 13px; }
        .rf-match-icon { width:30px; height:30px; color:#b9c7b5; background:#303d31; }
        .rf-match-count b { color:#dce9dc; font-size:17px; font-variant-numeric:tabular-nums; }
        .rf-match-summary { display:flex; gap:14px; margin:11px 0 8px; color:#b2c0b3; font-size:10px; }
        .rf-match-summary span { display:flex; align-items:center; gap:5px; }
        .rf-dot { width:6px; height:6px; border-radius:50%; }
        .rf-dot-played { background:#80c694; }
        .rf-dot-upcoming { background:#e0bc70; }
        .rf-opponents { display:flex; flex-wrap:wrap; gap:5px; }
        .rf-opponent { min-height:24px; display:inline-flex; align-items:center; gap:5px; padding:0 8px; border:1px solid #394a3d; border-radius:8px; color:#c0cbbf; background:#233228; font-size:9px; white-space:nowrap; }
        .rf-opponent.rf-scheduled { border-color:#756440; color:#e4cb91; background:#342f23; }
        .rf-opponent svg { stroke-width:0; }
        @media (max-width:360px) {
          .rf-identity { gap:8px; padding-inline:10px; }
          .rf-crest { width:34px; height:34px; }
          .rf-team-copy h2 { font-size:15px; }
          .rf-opponent { padding-inline:6px; font-size:8px; }
        }
      `}</style>
    </TeamOverviewFrame>
  );
}
