import {
  CalendarDays,
  Check,
  Clock3,
  Shield,
  Users,
} from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

export function OpponentSpotlight() {
  return (
    <TeamOverviewFrame>
      <style>{`
        .opponent-spotlight {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding-top: 5px;
          animation: os-arrive .4s ease-out both;
        }
        @keyframes os-arrive {
          from { opacity: 0; transform: translateY(7px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .opponent-spotlight * { box-sizing: border-box; }
        .opponent-spotlight .os-identity {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 3px 2px 1px;
        }
        .opponent-spotlight .os-overline {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .14em;
          text-transform: uppercase;
        }
        .opponent-spotlight .os-team {
          margin: 4px 0 0;
          color: var(--pc-foreground);
          font-size: 19px;
          font-weight: 760;
          letter-spacing: -.045em;
          line-height: 1.1;
        }
        .opponent-spotlight .os-season {
          display: flex;
          align-items: center;
          gap: 5px;
          margin-top: 5px;
          color: var(--pc-muted-foreground);
          font-size: 10px;
          font-weight: 600;
        }
        .opponent-spotlight .os-season svg { color: var(--pc-primary); }
        .opponent-spotlight .os-club-mark {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid rgba(129,201,151,.22);
          border-radius: 12px;
          color: var(--pc-primary);
          background: rgba(129,201,151,.08);
        }
        .opponent-spotlight .os-fixture {
          position: relative;
          overflow: hidden;
          min-height: 226px;
          padding: 16px;
          border: 1px solid #49654f;
          border-radius: 19px;
          background:
            radial-gradient(ellipse at 88% 78%, rgba(129,201,151,.12), transparent 46%),
            linear-gradient(145deg, #263d2c 0%, #1b2a20 74%);
        }
        .opponent-spotlight .os-fixture:before {
          position: absolute;
          right: -66px;
          bottom: -108px;
          width: 226px;
          height: 226px;
          border: 1px solid rgba(174,220,184,.15);
          border-radius: 50%;
          box-shadow: 0 0 0 22px rgba(174,220,184,.025), 0 0 0 48px rgba(174,220,184,.02);
          content: "";
          pointer-events: none;
        }
        .opponent-spotlight .os-fixture-head {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .opponent-spotlight .os-match-number {
          color: #c1d1c3;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: .13em;
          text-transform: uppercase;
        }
        .opponent-spotlight .os-status {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 9px;
          border: 1px solid rgba(129,201,151,.32);
          border-radius: 999px;
          color: #a9dfb7;
          background: rgba(129,201,151,.1);
          font-size: 10px;
          font-weight: 750;
        }
        .opponent-spotlight .os-anchor {
          position: relative;
          z-index: 1;
          margin-top: 22px;
        }
        .opponent-spotlight .os-label {
          color: #a8b9aa;
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .14em;
          text-transform: uppercase;
        }
        .opponent-spotlight .os-opponent {
          max-width: 300px;
          margin: 7px 0 0;
          color: #f0f4ed;
          font-size: clamp(29px, 8vw, 36px);
          font-weight: 780;
          letter-spacing: -.06em;
          line-height: .99;
        }
        .opponent-spotlight .os-divider {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          gap: 9px;
          margin-top: 20px;
          color: #aebcaf;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: .1em;
          text-transform: uppercase;
        }
        .opponent-spotlight .os-divider:after {
          height: 1px;
          flex: 1;
          background: rgba(220,240,222,.16);
          content: "";
        }
        .opponent-spotlight .os-support {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 9px;
        }
        .opponent-spotlight .os-stat {
          min-height: 64px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 11px;
          border: 1px solid var(--pc-border);
          border-radius: 14px;
          background: var(--pc-card);
        }
        .opponent-spotlight .os-stat-icon {
          display: grid;
          width: 31px;
          height: 31px;
          flex: 0 0 auto;
          place-items: center;
          border-radius: 10px;
          color: var(--pc-primary);
          background: rgba(129,201,151,.1);
        }
        .opponent-spotlight .os-stat-label {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 650;
        }
        .opponent-spotlight .os-stat-value {
          margin-top: 2px;
          color: var(--pc-foreground);
          font-size: 14px;
          font-weight: 760;
          letter-spacing: -.025em;
          line-height: 1.12;
          white-space: nowrap;
        }
        .opponent-spotlight .os-stat-value small {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 550;
          letter-spacing: 0;
        }
        .opponent-spotlight .os-stat-note {
          margin-top: 3px;
          color: var(--pc-muted-foreground);
          font-size: 8px;
          white-space: nowrap;
        }
        .opponent-spotlight .os-history {
          padding: 11px 12px 5px;
          border: 1px solid var(--pc-border);
          border-radius: 15px;
          background: rgba(27,42,32,.62);
        }
        .opponent-spotlight .os-history-heading {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 3px;
        }
        .opponent-spotlight .os-history-heading strong {
          color: var(--pc-foreground);
          font-size: 10px;
          font-weight: 720;
        }
        .opponent-spotlight .os-history-heading span {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 600;
        }
        .opponent-spotlight .os-history-list {
          display: grid;
          grid-template-columns: 1fr 1fr;
          column-gap: 13px;
        }
        .opponent-spotlight .os-history-item {
          min-width: 0;
          min-height: 31px;
          display: flex;
          align-items: center;
          gap: 6px;
          border-bottom: 1px solid rgba(220,240,222,.075);
          color: #c7d2c8;
          font-size: 9px;
          font-weight: 600;
        }
        .opponent-spotlight .os-history-item:nth-last-child(-n+2) { border-bottom: 0; }
        .opponent-spotlight .os-history-item svg {
          flex: 0 0 auto;
          color: #8ec99d;
        }
        .opponent-spotlight .os-history-item span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        @media (max-width: 360px) {
          .opponent-spotlight { gap: 9px; }
          .opponent-spotlight .os-fixture { min-height: 210px; padding: 14px; }
          .opponent-spotlight .os-anchor { margin-top: 18px; }
          .opponent-spotlight .os-opponent { font-size: 29px; }
          .opponent-spotlight .os-stat { gap: 7px; padding: 9px; }
          .opponent-spotlight .os-history-list { grid-template-columns: 1fr; }
          .opponent-spotlight .os-history-item:nth-last-child(-n+2) { border-bottom: 1px solid rgba(220,240,222,.075); }
          .opponent-spotlight .os-history-item:last-child { border-bottom: 0; }
        }
      `}</style>
      <section className="opponent-spotlight" aria-label="Team overview">
        <header className="os-identity">
          <div>
            <div className="os-overline">Team overview</div>
            <h2 className="os-team">Northstar U12 Blue</h2>
            <div className="os-season"><CalendarDays size={12} /><span>NSC · Fall 2026</span></div>
          </div>
          <div className="os-club-mark" aria-hidden="true"><Shield size={19} /></div>
        </header>

        <section className="os-fixture" aria-label="Scheduled match">
          <div className="os-fixture-head">
            <span className="os-match-number">Match 4</span>
            <span className="os-status"><Clock3 size={11} />Scheduled</span>
          </div>
          <div className="os-anchor">
            <div className="os-label">Opponent</div>
            <h3 className="os-opponent">East Ridge FC</h3>
          </div>
          <div className="os-divider">Scheduled match</div>
        </section>

        <div className="os-support" aria-label="Team totals">
          <div className="os-stat">
            <div className="os-stat-icon"><Users size={15} /></div>
            <div>
              <div className="os-stat-label">Roster</div>
              <div className="os-stat-value">14 <small>players</small></div>
            </div>
          </div>
          <div className="os-stat">
            <div className="os-stat-icon"><CalendarDays size={15} /></div>
            <div>
              <div className="os-stat-label">Season matches</div>
              <div className="os-stat-value">4 <small>total</small></div>
              <div className="os-stat-note">3 played · 1 scheduled</div>
            </div>
          </div>
        </div>

        <section className="os-history" aria-label="Played matches">
          <div className="os-history-heading">
            <strong>Played matches</strong>
            <span>Earlier this season</span>
          </div>
          <div className="os-history-list">
            <div className="os-history-item"><Check size={12} /><span>Cedar Valley United</span></div>
            <div className="os-history-item"><Check size={12} /><span>River Town SC</span></div>
            <div className="os-history-item"><Check size={12} /><span>Pine Hill FC</span></div>
          </div>
        </section>
      </section>
    </TeamOverviewFrame>
  );
}
