import {
  CalendarDays,
  Check,
  Clock3,
  Shield,
  Users,
} from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

const positionGroups = [
  { name: "Goalkeeper", positions: "GK", count: 1 },
  { name: "Defense", positions: "LB · CB · RB", count: 5 },
  { name: "Midfield", positions: "CM", count: 4 },
  { name: "Forward", positions: "LW · ST · RW", count: 4 },
];

const matches: { opponent: string; state: "Played" | "Scheduled"; score?: string }[] = [
  { opponent: "Cedar Valley United", state: "Played", score: "0–2" },
  { opponent: "River Town SC", state: "Played", score: "1–1" },
  { opponent: "Pine Hill FC", state: "Played", score: "3–1" },
  { opponent: "East Ridge FC", state: "Scheduled" },
];

export function RosterSeasonHybrid() {
  return (
    <TeamOverviewFrame>
      <div className="rsh-content">
        <section className="rsh-identity" aria-label="Team identity">
          <div className="rsh-crest"><Shield size={19} strokeWidth={1.8} /></div>
          <div className="rsh-team-copy">
            <span className="rsh-kicker">Team overview</span>
            <h2>Northstar U12 Blue</h2>
          </div>
          <div className="rsh-roster-total">
            <strong>14</strong>
            <span>players</span>
          </div>
        </section>

        <section className="rsh-roster" aria-label="Roster preview">
          <header className="rsh-section-head">
            <div className="rsh-section-title">
              <span className="rsh-icon"><Users size={15} /></span>
              <h3>Roster</h3>
            </div>
            <span className="rsh-preview-label">14 players · 4 groups</span>
          </header>
          <div className="rsh-position-grid">
            {positionGroups.map((group) => (
              <div className="rsh-position-group" key={group.name}>
                <span className="rsh-position-copy">
                  <strong>{group.name}</strong>
                  <small>{group.positions}</small>
                </span>
                <span className="rsh-position-count">{group.count}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rsh-season" aria-label="Season snapshot">
          <header className="rsh-season-head">
            <div className="rsh-section-title">
              <span className="rsh-season-icon"><CalendarDays size={15} /></span>
              <div>
                <h3>Season snapshot</h3>
                <p>Team–opponent</p>
              </div>
            </div>
            <div className="rsh-record" aria-label="Fall 2026 record: 1 win, 1 loss, 1 tie">
              <span>W–L–T</span>
              <strong>1–1–1</strong>
            </div>
          </header>
          <div className="rsh-season-stats">
            <span className="rsh-match-total"><strong>4</strong> matches</span>
            <span><i className="rsh-dot rsh-played-dot" />3 played</span>
            <span><i className="rsh-dot rsh-scheduled-dot" />1 scheduled</span>
            <span className="rsh-progress" aria-label="3 of 4 matches played"><i /></span>
          </div>
          <div className="rsh-match-list">
            {matches.map((match) => {
              const played = match.state === "Played";
              return (
                <div className={`rsh-match${played ? "" : " is-scheduled"}`} key={match.opponent}>
                  <span className={`rsh-status-icon${played ? " is-played" : ""}`}>
                    {played ? <Check size={12} strokeWidth={2.5} /> : <Clock3 size={12} />}
                  </span>
                  <span className="rsh-opponent">{match.opponent}</span>
                  {played ? (
                    <span className="rsh-score" aria-label={`Score ${match.score}`}>{match.score}</span>
                  ) : (
                    <span className="rsh-status">{match.state}</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <style>{`
        .rsh-content { display:flex; flex-direction:column; gap:10px; padding-top:2px; }
        .rsh-identity, .rsh-roster, .rsh-season {
          border:1px solid var(--pc-border); border-radius:15px; background:var(--pc-card);
        }
        .rsh-identity {
          min-height:70px; display:flex; align-items:center; gap:10px; padding:11px 12px;
          background:linear-gradient(112deg,#24392b 0%,var(--pc-card) 72%);
        }
        .rsh-crest {
          width:37px; height:37px; flex:0 0 auto; display:grid; place-items:center;
          border:1px solid #54745d; border-radius:12px; color:#a5d6ae; background:#2b4433;
        }
        .rsh-team-copy { min-width:0; flex:1; }
        .rsh-kicker { display:block; margin-bottom:3px; color:#a7b9aa; font-size:9px; font-weight:750; letter-spacing:.13em; text-transform:uppercase; }
        .rsh-team-copy h2 { overflow:hidden; margin:0; color:var(--pc-foreground); font-size:16px; font-weight:760; letter-spacing:-.035em; line-height:20px; text-overflow:ellipsis; white-space:nowrap; }
        .rsh-roster-total { min-width:48px; display:flex; flex-direction:column; align-items:center; padding-left:10px; border-left:1px solid var(--pc-border); }
        .rsh-roster-total strong { color:#dceddc; font-size:19px; line-height:20px; font-variant-numeric:tabular-nums; }
        .rsh-roster-total span { margin-top:2px; color:var(--pc-muted-foreground); font-size:9px; }
        .rsh-roster { padding:11px 12px 5px; }
        .rsh-section-head, .rsh-season-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
        .rsh-section-title { min-width:0; display:flex; align-items:center; gap:8px; }
        .rsh-icon, .rsh-season-icon {
          width:29px; height:29px; flex:0 0 auto; display:grid; place-items:center;
          border-radius:9px; color:#a3d5ad; background:#2a4031;
        }
        .rsh-section-title h3 { margin:0; color:var(--pc-foreground); font-size:13px; font-weight:730; letter-spacing:-.015em; line-height:17px; }
        .rsh-section-title p { margin:1px 0 0; color:var(--pc-muted-foreground); font-size:9px; line-height:12px; }
        .rsh-preview-label { color:#91a394; font-size:9px; white-space:nowrap; }
        .rsh-position-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px 8px; margin-top:9px; }
        .rsh-position-group { min-width:0; min-height:39px; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:5px 8px; border:1px solid #334439; border-radius:10px; background:rgba(48,69,54,.34); }
        .rsh-position-copy { min-width:0; display:flex; flex-direction:column; gap:2px; }
        .rsh-position-copy strong { overflow:hidden; color:#e5ece4; font-size:10px; font-weight:680; text-overflow:ellipsis; white-space:nowrap; }
        .rsh-position-copy small { color:#91a394; font-size:8px; line-height:1; letter-spacing:.035em; white-space:nowrap; }
        .rsh-position-count { width:22px; height:22px; display:grid; place-items:center; flex:0 0 auto; border-radius:7px; color:#dceddc; background:#314538; font-size:11px; font-weight:750; font-variant-numeric:tabular-nums; }
        .rsh-season { padding:11px 12px 9px; background:linear-gradient(145deg,rgba(129,201,151,.045),transparent 42%),#1b2a20; }
        .rsh-season-icon { color:#b9c7b5; background:#303d31; }
        .rsh-record { flex:0 0 auto; display:flex; flex-direction:column; align-items:flex-end; gap:2px; padding:5px 8px 4px; border:1px solid #47644d; border-radius:9px; background:rgba(128,198,148,.09); }
        .rsh-record span { color:#a6bdab; font-size:8px; font-weight:750; letter-spacing:.11em; line-height:1; }
        .rsh-record strong { color:#dceddc; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:14px; font-weight:800; letter-spacing:.01em; line-height:16px; font-variant-numeric:tabular-nums; }
        .rsh-match-total { display:flex; align-items:baseline; gap:3px; color:var(--pc-muted-foreground); white-space:nowrap; }
        .rsh-match-total strong { color:#dce9dc; font-size:11px; line-height:1; font-variant-numeric:tabular-nums; }
        .rsh-season-stats { display:flex; align-items:center; gap:10px; margin:9px 0 6px; color:#b2c0b3; font-size:9px; }
        .rsh-season-stats > span:not(.rsh-progress) { display:flex; align-items:center; gap:5px; white-space:nowrap; }
        .rsh-dot { width:6px; height:6px; border-radius:50%; }
        .rsh-played-dot { background:#80c694; }
        .rsh-scheduled-dot { background:#d0b16c; }
        .rsh-progress { height:3px; min-width:18px; flex:1; overflow:hidden; border-radius:5px; background:#344538; }
        .rsh-progress i { display:block; width:75%; height:100%; border-radius:inherit; background:#85c596; }
        .rsh-match-list { border-top:1px solid rgba(162,177,165,.12); }
        .rsh-match { min-height:31px; display:flex; align-items:center; gap:7px; border-bottom:1px solid rgba(162,177,165,.1); }
        .rsh-match:last-child { border-bottom:0; }
        .rsh-status-icon { width:17px; height:17px; flex:0 0 auto; display:grid; place-items:center; border:1px solid #44644c; border-radius:50%; color:#a5d7ae; background:#23392a; }
        .rsh-status-icon:not(.is-played) { border-color:#665a3c; color:#d2bd80; background:#302f22; }
        .rsh-opponent { min-width:0; overflow:hidden; color:#e2ebe3; font-size:10px; font-weight:580; text-overflow:ellipsis; white-space:nowrap; }
        .rsh-status { flex:0 0 auto; margin-left:auto; color:#819487; font-size:9px; }
        .rsh-match.is-scheduled .rsh-status { color:#c4b278; font-weight:650; }
        .rsh-score { flex:0 0 auto; min-width:34px; margin-left:auto; color:#dce9dc; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:11px; font-weight:750; letter-spacing:.015em; text-align:right; font-variant-numeric:tabular-nums; }
        @media (max-width:360px) {
          .rsh-identity, .rsh-roster, .rsh-season { padding-right:10px; padding-left:10px; }
          .rsh-team-copy h2 { font-size:15px; }
          .rsh-season-stats { gap:7px; }
          .rsh-match { gap:6px; }
          .rsh-opponent { font-size:9px; }
        }
      `}</style>
    </TeamOverviewFrame>
  );
}
