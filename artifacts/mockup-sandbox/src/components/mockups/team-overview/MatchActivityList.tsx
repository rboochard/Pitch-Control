import { CalendarDays, Check, Clock3, Users } from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

export function MatchActivityList() {
  return (
    <TeamOverviewFrame>
      <style>{`
        .match-activity {
          --mal-line: rgba(186, 211, 190, .15);
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 8px 1px 4px;
          animation: mal-enter .38s ease-out both;
        }
        @keyframes mal-enter {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .match-activity, .match-activity * { box-sizing: border-box; }
        .mal-team {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 10px;
          padding: 1px 1px 0;
        }
        .mal-overline {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .14em;
          text-transform: uppercase;
        }
        .mal-team h2 {
          margin: 4px 0 5px;
          color: var(--pc-foreground);
          font-size: 21px;
          font-weight: 760;
          letter-spacing: -.045em;
          line-height: 1.08;
        }
        .mal-team .team-overview-season { margin-top: 0; font-size: 10px; }
        .mal-roster {
          display: flex;
          align-items: center;
          gap: 6px;
          flex: 0 0 auto;
          margin-bottom: 2px;
          padding: 7px 9px;
          border: 1px solid var(--pc-border);
          border-radius: 11px;
          color: #dce7dc;
          background: rgba(129,201,151,.07);
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        .mal-roster svg { color: var(--pc-primary); }
        .mal-summary {
          display: grid;
          grid-template-columns: 1fr auto;
          align-items: center;
          gap: 10px;
          padding: 11px 12px;
          border: 1px solid var(--pc-border);
          border-radius: 14px;
          background: var(--pc-card);
        }
        .mal-summary-label {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .1em;
          text-transform: uppercase;
        }
        .mal-summary-main {
          margin-top: 3px;
          color: var(--pc-foreground);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: -.01em;
        }
        .mal-counts {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #c4d0c5;
          font-size: 9px;
          font-weight: 650;
          white-space: nowrap;
        }
        .mal-counts b {
          display: inline-grid;
          width: 20px;
          height: 20px;
          place-items: center;
          border-radius: 7px;
          color: #d9e8db;
          background: rgba(255,255,255,.07);
          font-size: 10px;
          font-variant-numeric: tabular-nums;
        }
        .mal-counts .mal-upcoming-count { color: #a6dfb5; background: rgba(129,201,151,.14); }
        .mal-list {
          overflow: hidden;
          border: 1px solid var(--pc-border);
          border-radius: 16px;
          background: rgba(27,42,32,.72);
        }
        .mal-list-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          padding: 11px 12px 8px;
        }
        .mal-list-title {
          color: var(--pc-foreground);
          font-size: 12px;
          font-weight: 740;
          letter-spacing: -.01em;
        }
        .mal-list-subtitle {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 600;
        }
        .mal-fixture {
          position: relative;
          display: grid;
          grid-template-columns: 29px minmax(0, 1fr) auto;
          align-items: center;
          gap: 9px;
          min-height: 72px;
          margin: 0 8px 6px;
          padding: 10px;
          border: 1px solid rgba(129,201,151,.33);
          border-radius: 12px;
          background: linear-gradient(105deg, rgba(65,103,72,.34), rgba(35,54,40,.42));
        }
        .mal-fixture-mark {
          display: grid;
          width: 29px;
          height: 29px;
          place-items: center;
          border: 1px solid rgba(129,201,151,.31);
          border-radius: 9px;
          color: #a5dfb5;
          background: rgba(129,201,151,.1);
        }
        .mal-fixture-copy, .mal-played-copy { min-width: 0; }
        .mal-match-id {
          display: block;
          color: #a5d7af;
          font-size: 8px;
          font-weight: 750;
          letter-spacing: .12em;
          line-height: 1.2;
          text-transform: uppercase;
        }
        .mal-fixture-name {
          overflow: hidden;
          display: block;
          margin-top: 4px;
          color: var(--pc-foreground);
          font-size: 12px;
          font-weight: 720;
          letter-spacing: -.02em;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mal-scheduled {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 6px;
          border: 1px solid rgba(129,201,151,.28);
          border-radius: 999px;
          color: #a8dfb6;
          background: rgba(129,201,151,.08);
          font-size: 8px;
          font-weight: 750;
          white-space: nowrap;
        }
        .mal-divider {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 3px 13px 2px;
          color: #8f9f92;
          font-size: 8px;
          font-weight: 750;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .mal-divider:after { height: 1px; flex: 1; background: var(--mal-line); content: ""; }
        .mal-played-row {
          display: grid;
          grid-template-columns: 25px minmax(0, 1fr) auto;
          align-items: center;
          gap: 9px;
          min-height: 45px;
          margin: 0 12px;
          border-bottom: 1px solid rgba(220,240,222,.075);
        }
        .mal-played-row:last-child { border-bottom: 0; }
        .mal-played-check {
          display: grid;
          width: 23px;
          height: 23px;
          place-items: center;
          border-radius: 8px;
          color: #a6c4aa;
          background: rgba(129,201,151,.09);
        }
        .mal-played-name {
          overflow: hidden;
          color: #d5dfd6;
          font-size: 10px;
          font-weight: 630;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mal-played-state {
          color: #8fa092;
          font-size: 8px;
          font-weight: 650;
        }
        .mal-footnote {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 0 3px;
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 550;
        }
        .mal-footnote svg { color: var(--pc-primary); }
        @media (max-width: 360px) {
          .mal-team h2 { font-size: 19px; }
          .mal-fixture { grid-template-columns: 27px minmax(0, 1fr) auto; gap: 7px; padding: 9px; }
          .mal-scheduled { font-size: 7px; }
          .mal-counts { gap: 5px; font-size: 8px; }
        }
      `}</style>
      <section className="match-activity" aria-label="Team match activity">
        <header className="mal-team">
          <div>
            <div className="mal-overline">Team overview</div>
            <h2>Northstar U12 Blue</h2>
            <div className="team-overview-season"><CalendarDays size={12} /><span>NSC · Fall 2026</span></div>
          </div>
          <div className="mal-roster"><Users size={14} /><span>14 players</span></div>
        </header>

        <div className="mal-summary" aria-label="Match summary">
          <div>
            <div className="mal-summary-label">Season matches</div>
            <div className="mal-summary-main">4 matches total</div>
          </div>
          <div className="mal-counts">
            <span><b>3</b> played</span>
            <span><b className="mal-upcoming-count">1</b> scheduled</span>
          </div>
        </div>

        <section className="mal-list" aria-label="Match activity list">
          <div className="mal-list-head">
            <span className="mal-list-title">Match activity</span>
            <span className="mal-list-subtitle">Fall 2026</span>
          </div>
          <div className="mal-fixture">
            <span className="mal-fixture-mark"><Clock3 size={15} /></span>
            <div className="mal-fixture-copy">
              <span className="mal-match-id">Match 4</span>
              <strong className="mal-fixture-name">East Ridge FC</strong>
            </div>
            <span className="mal-scheduled"><Clock3 size={10} />Scheduled</span>
          </div>
          <div className="mal-divider">Played · 3</div>
          <div className="mal-played-row">
            <span className="mal-played-check"><Check size={13} /></span>
            <span className="mal-played-name">Cedar Valley United</span>
            <span className="mal-played-state">Played</span>
          </div>
          <div className="mal-played-row">
            <span className="mal-played-check"><Check size={13} /></span>
            <span className="mal-played-name">River Town SC</span>
            <span className="mal-played-state">Played</span>
          </div>
          <div className="mal-played-row">
            <span className="mal-played-check"><Check size={13} /></span>
            <span className="mal-played-name">Pine Hill FC</span>
            <span className="mal-played-state">Played</span>
          </div>
          <div style={{ height: 5 }} />
        </section>
        <div className="mal-footnote"><CalendarDays size={12} />A quick view of this season’s fixtures and results.</div>
      </section>
    </TeamOverviewFrame>
  );
}
