import {
  CalendarDays,
  Check,
  Clock3,
  Shield,
  Users,
} from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

const matches = [
  { opponent: "Cedar Valley United", state: "Played" },
  { opponent: "River Town SC", state: "Played" },
  { opponent: "Pine Hill FC", state: "Played" },
  { opponent: "East Ridge FC", state: "Scheduled" },
];

export function SeasonSnapshot() {
  return (
    <TeamOverviewFrame>
      <section className="team-overview-card season-snapshot">
        <div className="snapshot-topline">
          <span className="snapshot-kicker"><CalendarDays size={13} /> SEASON SNAPSHOT</span>
          <span className="snapshot-season">FALL <b>’26</b></span>
        </div>

        <div className="snapshot-identity">
          <div className="snapshot-crest"><Shield size={21} strokeWidth={1.7} /></div>
          <div>
            <h2>Northstar U12 Blue</h2>
            <p>Northstar Soccer Club <span>·</span> NSC</p>
          </div>
        </div>

        <div className="snapshot-overview">
          <div className="snapshot-match-count">
            <span className="snapshot-big-number">04</span>
            <span className="snapshot-count-label">matches<br />this season</span>
          </div>
          <div className="snapshot-breakdown">
            <div className="snapshot-breakdown-row">
              <span className="snapshot-dot snapshot-dot-played" />
              <span>Played</span><b>3</b>
            </div>
            <div className="snapshot-breakdown-row">
              <span className="snapshot-dot snapshot-dot-upcoming" />
              <span>Scheduled</span><b>1</b>
            </div>
            <div className="snapshot-bar" aria-label="Three of four matches played">
              <i />
            </div>
          </div>
        </div>

        <div className="snapshot-list-heading">
          <span>Match activity</span>
          <span className="snapshot-list-meta">3 played <span>·</span> 1 ahead</span>
        </div>
        <div className="snapshot-match-list">
          {matches.map((match, index) => {
            const played = match.state === "Played";
            return (
              <div className={`snapshot-match-row${played ? "" : " is-scheduled"}`} key={match.opponent}>
                <div className={`snapshot-match-marker${played ? " is-played" : ""}`}>
                  {played ? <Check size={12} strokeWidth={2.6} /> : <Clock3 size={12} />}
                </div>
                <span className="snapshot-match-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="snapshot-opponent">{match.opponent}</span>
                <span className="snapshot-match-status">{match.state}</span>
              </div>
            );
          })}
        </div>

        <div className="snapshot-footer">
          <div className="snapshot-roster-icon"><Users size={15} /></div>
          <span className="snapshot-roster-label">Season roster</span>
          <strong>14 <small>players</small></strong>
          <span className="snapshot-seasons">4 seasons</span>
        </div>
      </section>

      <style>{`
        .season-snapshot {
          margin-top: 13px;
          padding: 15px 14px 13px;
          border-color: #3c5142;
          border-radius: 17px;
          background:
            linear-gradient(145deg, rgba(129, 201, 151, .055), transparent 42%),
            #1b2a20;
          box-shadow: 0 10px 26px rgba(4, 12, 7, .16);
        }
        .snapshot-topline {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(162, 177, 165, .16);
        }
        .snapshot-kicker {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #a2b1a5;
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .13em;
        }
        .snapshot-kicker svg { color: #81c997; }
        .snapshot-season {
          color: #a2b1a5;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: .12em;
        }
        .snapshot-season b {
          margin-left: 3px;
          color: #d9e8dc;
          font-size: 11px;
          letter-spacing: .02em;
        }
        .snapshot-identity {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 14px 0 15px;
        }
        .snapshot-crest {
          width: 40px;
          height: 40px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border: 1px solid #48624f;
          border-radius: 13px;
          color: #a3d8af;
          background: #24382a;
        }
        .snapshot-identity h2 {
          margin: 0;
          color: #f0f4ed;
          font-size: 17px;
          font-weight: 760;
          letter-spacing: -.035em;
          line-height: 1.2;
        }
        .snapshot-identity p {
          margin: 4px 0 0;
          color: #a2b1a5;
          font-size: 10px;
          line-height: 1.3;
        }
        .snapshot-identity p span { padding: 0 3px; color: #6e8272; }
        .snapshot-overview {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 12px 13px;
          border: 1px solid rgba(129, 201, 151, .16);
          border-radius: 13px;
          background: #17251c;
        }
        .snapshot-match-count {
          min-width: 87px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .snapshot-big-number {
          color: #b6e2bf;
          font-size: 34px;
          font-weight: 750;
          letter-spacing: -.08em;
          line-height: 1;
          font-variant-numeric: tabular-nums;
        }
        .snapshot-count-label {
          color: #a2b1a5;
          font-size: 9px;
          line-height: 1.35;
        }
        .snapshot-breakdown { flex: 1; min-width: 0; }
        .snapshot-breakdown-row {
          display: flex;
          align-items: center;
          gap: 6px;
          margin: 2px 0 5px;
          color: #a2b1a5;
          font-size: 10px;
        }
        .snapshot-breakdown-row b {
          margin-left: auto;
          color: #e0e9e1;
          font-size: 10px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .snapshot-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
        }
        .snapshot-dot-played { background: #81c997; }
        .snapshot-dot-upcoming { background: #c4a96a; }
        .snapshot-bar {
          height: 3px;
          overflow: hidden;
          margin-top: 8px;
          border-radius: 4px;
          background: #334439;
        }
        .snapshot-bar i {
          display: block;
          width: 75%;
          height: 100%;
          border-radius: inherit;
          background: #81c997;
        }
        .snapshot-list-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          margin: 17px 1px 6px;
          color: #dce8dd;
          font-size: 12px;
          font-weight: 700;
        }
        .snapshot-list-meta {
          color: #829487;
          font-size: 9px;
          font-weight: 550;
        }
        .snapshot-list-meta span { padding: 0 3px; color: #607264; }
        .snapshot-match-list { display: flex; flex-direction: column; }
        .snapshot-match-row {
          min-height: 35px;
          display: flex;
          align-items: center;
          gap: 8px;
          border-bottom: 1px solid rgba(162, 177, 165, .1);
        }
        .snapshot-match-row:last-child { border-bottom: 0; }
        .snapshot-match-marker {
          width: 19px;
          height: 19px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border: 1px solid #526347;
          border-radius: 50%;
          color: #d2bd80;
          background: #302f22;
        }
        .snapshot-match-marker.is-played {
          border-color: #44644c;
          color: #a5d7ae;
          background: #23392a;
        }
        .snapshot-match-index {
          width: 14px;
          color: #718276;
          font-size: 9px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .snapshot-opponent {
          min-width: 0;
          overflow: hidden;
          color: #e2ebe3;
          font-size: 11px;
          font-weight: 580;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .snapshot-match-status {
          flex: 0 0 auto;
          margin-left: auto;
          color: #819487;
          font-size: 9px;
        }
        .snapshot-match-row.is-scheduled .snapshot-match-status {
          color: #c4b278;
          font-weight: 650;
        }
        .snapshot-footer {
          min-height: 39px;
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 10px;
          padding: 0 10px;
          border-radius: 11px;
          background: #24352a;
        }
        .snapshot-roster-icon { display: flex; color: #91caa0; }
        .snapshot-roster-label {
          color: #c1cec3;
          font-size: 10px;
          font-weight: 600;
        }
        .snapshot-footer strong {
          margin-left: auto;
          color: #edf4ed;
          font-size: 13px;
          font-variant-numeric: tabular-nums;
        }
        .snapshot-footer small {
          color: #a2b1a5;
          font-size: 9px;
          font-weight: 500;
        }
        .snapshot-seasons {
          padding-left: 8px;
          border-left: 1px solid #46584a;
          color: #a2b1a5;
          font-size: 9px;
        }
        @media (max-width: 360px) {
          .season-snapshot { padding-right: 11px; padding-left: 11px; }
          .snapshot-overview { gap: 10px; padding-right: 9px; padding-left: 9px; }
          .snapshot-match-row { gap: 6px; }
          .snapshot-opponent { font-size: 10px; }
        }
      `}</style>
    </TeamOverviewFrame>
  );
}
