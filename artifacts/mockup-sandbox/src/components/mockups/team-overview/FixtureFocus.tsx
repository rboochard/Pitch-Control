import {
  CalendarDays,
  Check,
  Clipboard,
  Clock3,
  Users,
} from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

export function FixtureFocus() {
  return (
    <TeamOverviewFrame>
      <style>{`
        .fixture-focus {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding-top: 4px;
          animation: fixture-arrive .42s ease-out both;
        }
        @keyframes fixture-arrive {
          from { opacity: 0; transform: translateY(7px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .fixture-focus * { box-sizing: border-box; }
        .fixture-focus .ff-identity {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 11px 2px 1px;
        }
        .fixture-focus .ff-team-label {
          color: var(--pc-muted-foreground);
          font-size: 10px;
          font-weight: 750;
          letter-spacing: .13em;
          line-height: 1.2;
          text-transform: uppercase;
        }
        .fixture-focus .ff-team-name {
          margin: 5px 0 0;
          color: var(--pc-foreground);
          font-size: 21px;
          font-weight: 760;
          letter-spacing: -.045em;
          line-height: 1.08;
        }
        .fixture-focus .ff-season-tag {
          display: inline-flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 5px;
          margin-top: 1px;
          padding: 7px 9px;
          border: 1px solid var(--pc-border);
          border-radius: 999px;
          color: var(--pc-muted-foreground);
          background: rgba(255,255,255,.025);
          font-size: 10px;
          font-weight: 650;
          white-space: nowrap;
        }
        .fixture-focus .ff-season-tag svg { color: var(--pc-primary); }
        .fixture-focus .ff-match {
          position: relative;
          overflow: hidden;
          padding: 15px 14px 13px;
          border: 1px solid #49654f;
          border-radius: 17px;
          background: linear-gradient(145deg, #243a2a 0%, #1b2a20 70%);
        }
        .fixture-focus .ff-match:after {
          position: absolute;
          top: -45px;
          right: -35px;
          width: 136px;
          height: 136px;
          border: 1px solid rgba(129,201,151,.13);
          border-radius: 50%;
          content: "";
          box-shadow: 0 0 0 17px rgba(129,201,151,.025), 0 0 0 35px rgba(129,201,151,.018);
          pointer-events: none;
        }
        .fixture-focus .ff-match-top {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .fixture-focus .ff-match-kicker {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #bfd1c1;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .fixture-focus .ff-match-kicker svg { color: var(--pc-primary); }
        .fixture-focus .ff-status {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 8px;
          border: 1px solid rgba(129,201,151,.34);
          border-radius: 999px;
          color: #a5dfb5;
          background: rgba(129,201,151,.09);
          font-size: 10px;
          font-weight: 750;
        }
        .fixture-focus .ff-versus {
          position: relative;
          z-index: 1;
          display: grid;
          grid-template-columns: 1fr 35px 1fr;
          align-items: center;
          margin: 17px 0 13px;
        }
        .fixture-focus .ff-side {
          display: flex;
          min-width: 0;
          flex-direction: column;
          gap: 5px;
        }
        .fixture-focus .ff-side:last-child { align-items: flex-end; text-align: right; }
        .fixture-focus .ff-side small {
          color: #9bab9e;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: .1em;
          text-transform: uppercase;
        }
        .fixture-focus .ff-side strong {
          overflow: hidden;
          color: var(--pc-foreground);
          font-size: 15px;
          font-weight: 740;
          letter-spacing: -.025em;
          line-height: 1.15;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .fixture-focus .ff-versus-mark {
          display: grid;
          width: 30px;
          height: 30px;
          place-items: center;
          justify-self: center;
          border: 1px solid rgba(255,255,255,.12);
          border-radius: 50%;
          color: #b5c3b8;
          background: rgba(9,20,12,.3);
          font-size: 9px;
          font-weight: 750;
          letter-spacing: .06em;
        }
        .fixture-focus .ff-match-foot {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          gap: 7px;
          padding-top: 10px;
          border-top: 1px solid rgba(220,240,222,.1);
          color: #b5c2b7;
          font-size: 10px;
          font-weight: 600;
        }
        .fixture-focus .ff-match-foot svg { color: var(--pc-primary); }
        .fixture-focus .ff-context-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 9px;
        }
        .fixture-focus .ff-stat {
          min-height: 67px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 11px;
          border: 1px solid var(--pc-border);
          border-radius: 14px;
          background: var(--pc-card);
        }
        .fixture-focus .ff-stat-icon {
          display: grid;
          width: 32px;
          height: 32px;
          flex: 0 0 auto;
          place-items: center;
          border-radius: 10px;
          color: var(--pc-primary);
          background: rgba(129,201,151,.1);
        }
        .fixture-focus .ff-stat-copy { min-width: 0; }
        .fixture-focus .ff-stat-label {
          color: var(--pc-muted-foreground);
          font-size: 10px;
          font-weight: 650;
        }
        .fixture-focus .ff-stat-line {
          margin-top: 2px;
          color: var(--pc-foreground);
          font-size: 15px;
          font-weight: 750;
          letter-spacing: -.02em;
          line-height: 1.1;
        }
        .fixture-focus .ff-stat-line span {
          color: var(--pc-muted-foreground);
          font-size: 10px;
          font-weight: 550;
          letter-spacing: 0;
        }
        .fixture-focus .ff-history {
          padding: 12px;
          border: 1px solid var(--pc-border);
          border-radius: 15px;
          background: rgba(27,42,32,.68);
        }
        .fixture-focus .ff-history-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 10px;
        }
        .fixture-focus .ff-history-title {
          color: var(--pc-foreground);
          font-size: 11px;
          font-weight: 720;
        }
        .fixture-focus .ff-history-count {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 650;
        }
        .fixture-focus .ff-opponents {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .fixture-focus .ff-opponent {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-height: 25px;
          padding: 0 8px;
          border: 1px solid rgba(129,201,151,.18);
          border-radius: 999px;
          color: #c2cec3;
          background: rgba(129,201,151,.055);
          font-size: 9px;
          font-weight: 600;
          white-space: nowrap;
        }
        .fixture-focus .ff-opponent svg { color: #8ec99d; }
        .fixture-focus .ff-roster-preview {
          padding: 11px 12px 10px;
          border: 1px solid var(--pc-border);
          border-radius: 14px;
          background: rgba(27,42,32,.42);
        }
        .fixture-focus .ff-roster-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
        }
        .fixture-focus .ff-roster-heading strong {
          color: var(--pc-foreground);
          font-size: 10px;
          font-weight: 720;
        }
        .fixture-focus .ff-roster-heading span {
          color: var(--pc-muted-foreground);
          font-size: 9px;
          font-weight: 600;
        }
        .fixture-focus .ff-player-list {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 6px;
        }
        .fixture-focus .ff-player {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 7px;
          border-radius: 9px;
          color: #dce7dd;
          background: rgba(255,255,255,.035);
          font-size: 9px;
          font-weight: 650;
        }
        .fixture-focus .ff-player-number {
          display: grid;
          width: 20px;
          height: 20px;
          flex: 0 0 auto;
          place-items: center;
          border: 1px solid rgba(129,201,151,.2);
          border-radius: 7px;
          color: var(--pc-primary);
          font-size: 9px;
          font-variant-numeric: tabular-nums;
        }
        .fixture-focus .ff-player-name {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .fixture-focus .ff-identity { padding-top: 8px; }
        .fixture-focus .ff-season-tag { display: none; }
        .fixture-focus .ff-match { padding: 14px; }
        .fixture-focus .ff-match-kicker { letter-spacing: .09em; }
        .fixture-focus .ff-versus {
          grid-template-columns: 1fr;
          margin: 14px 0 2px;
        }
        .fixture-focus .ff-versus-mark { display: none; }
        .fixture-focus .ff-side strong { font-size: 18px; }
        .fixture-focus .ff-match-foot { display: none; }
        .fixture-focus .ff-stat { min-height: 66px; }
        .fixture-focus .ff-history { padding: 11px 12px 8px; }
        .fixture-focus .ff-history-head { margin-bottom: 4px; }
        .fixture-focus .ff-opponents {
          flex-direction: column;
          gap: 0;
        }
        .fixture-focus .ff-opponent {
          width: 100%;
          min-height: 32px;
          justify-content: space-between;
          padding: 0 2px;
          border: 0;
          border-bottom: 1px solid rgba(220,240,222,.08);
          border-radius: 0;
          background: transparent;
          font-size: 10px;
        }
        .fixture-focus .ff-opponent:last-child { border-bottom: 0; }
        .fixture-focus .ff-opponent-name {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .fixture-focus .ff-opponent small {
          color: var(--pc-muted-foreground);
          font-size: 9px;
        }
        .fixture-focus .ff-roster-preview { display: none; }
        @media (max-width: 360px) {
          .fixture-focus .ff-team-name { font-size: 19px; }
          .fixture-focus .ff-side strong { font-size: 13px; }
        }
      `}</style>
      <section className="fixture-focus" aria-label="Team overview">
        <div className="ff-identity">
          <div>
            <div className="ff-team-label">Team overview</div>
            <h2 className="ff-team-name">Northstar U12 Blue</h2>
            <div className="team-overview-season"><CalendarDays size={13} /><span>NSC · Fall 2026</span></div>
          </div>
        </div>

        <section className="ff-match" aria-label="Scheduled match">
          <div className="ff-match-top">
            <div className="ff-match-kicker"><Clipboard size={13} />Match 4</div>
            <span className="ff-status"><Clock3 size={11} />Scheduled</span>
          </div>
          <div className="ff-versus">
            <div className="ff-side">
              <small>Opponent</small>
              <strong>East Ridge FC</strong>
            </div>
          </div>
        </section>

        <div className="ff-context-row" aria-label="Team totals">
          <div className="ff-stat">
            <div className="ff-stat-icon"><Users size={16} /></div>
            <div className="ff-stat-copy">
              <div className="ff-stat-label">Roster</div>
              <div className="ff-stat-line">14 <span>players</span></div>
            </div>
          </div>
          <div className="ff-stat">
            <div className="ff-stat-icon"><CalendarDays size={16} /></div>
            <div className="ff-stat-copy">
              <div className="ff-stat-label">Matches</div>
              <div className="ff-stat-line">4 <span>total</span></div>
              <div className="ff-stat-label">3 played · 1 scheduled</div>
            </div>
          </div>
        </div>

        <section className="ff-history" aria-label="Previous matches">
          <div className="ff-history-head">
            <span className="ff-history-title">Previous matches</span>
          </div>
          <div className="ff-opponents">
            <span className="ff-opponent"><span className="ff-opponent-name"><Check size={11} />Cedar Valley United</span><small>Played</small></span>
            <span className="ff-opponent"><span className="ff-opponent-name"><Check size={11} />River Town SC</span><small>Played</small></span>
            <span className="ff-opponent"><span className="ff-opponent-name"><Check size={11} />Pine Hill FC</span><small>Played</small></span>
          </div>
        </section>
      </section>
    </TeamOverviewFrame>
  );
}
