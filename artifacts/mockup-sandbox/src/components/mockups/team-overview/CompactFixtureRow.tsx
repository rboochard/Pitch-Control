import { CalendarDays, Check, Clock3, Users, ClipboardList, ChevronRight } from "lucide-react";
import "./_group.css";
import { TeamOverviewFrame } from "./_TeamOverviewFrame";

export function CompactFixtureRow() {
  return (
    <TeamOverviewFrame>
      <style>{`
        .compact-overview {
          display:flex; flex-direction:column; padding-top:8px;
          animation: compact-in .38s ease-out both;
        }
        @keyframes compact-in { from {opacity:0; transform:translateY(6px)} to {opacity:1; transform:translateY(0)} }
        .compact-overview * { box-sizing:border-box; }
        .co-identity { padding:5px 1px 14px; }
        .co-kicker { color:var(--pc-muted-foreground); font-size:10px; font-weight:750; letter-spacing:.14em; text-transform:uppercase; }
        .co-name { margin:5px 0 4px; color:var(--pc-foreground); font-size:22px; line-height:1.08; letter-spacing:-.045em; font-weight:760; }
        .co-season { display:flex; align-items:center; gap:5px; color:var(--pc-muted-foreground); font-size:11px; }
        .co-season svg { color:var(--pc-primary); }
        .co-fixture {
          display:flex; align-items:center; gap:11px; min-height:67px; padding:10px 11px;
          border:1px solid #49654f; border-radius:13px; background:#213329;
        }
        .co-fixture-mark { width:34px; height:34px; flex:0 0 auto; display:grid; place-items:center; border-radius:10px; color:var(--pc-primary); background:rgba(129,201,151,.12); }
        .co-fixture-copy { min-width:0; flex:1; }
        .co-fixture-meta { display:flex; align-items:center; gap:6px; color:#b8c9bc; font-size:9px; font-weight:750; letter-spacing:.1em; text-transform:uppercase; }
        .co-fixture-meta .dot { width:4px; height:4px; border-radius:50%; background:var(--pc-primary); }
        .co-opponent { overflow:hidden; margin-top:4px; color:var(--pc-foreground); font-size:14px; font-weight:730; letter-spacing:-.02em; text-overflow:ellipsis; white-space:nowrap; }
        .co-chevron { color:#819286; }
        .co-totals { display:grid; grid-template-columns:1fr 1fr; margin:16px 0 17px; padding:12px 0; border-top:1px solid var(--pc-border); border-bottom:1px solid var(--pc-border); }
        .co-total { min-width:0; display:flex; align-items:center; gap:9px; padding:0 8px; }
        .co-total + .co-total { border-left:1px solid var(--pc-border); padding-left:13px; }
        .co-total-icon { color:var(--pc-primary); }
        .co-total-number { color:var(--pc-foreground); font-size:19px; line-height:1; font-weight:760; font-variant-numeric:tabular-nums; }
        .co-total-label { margin-top:4px; color:var(--pc-muted-foreground); font-size:10px; }
        .co-season-record { margin-top:4px; color:#c4d1c6; font-size:9px; white-space:nowrap; }
        .co-history-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; }
        .co-history-title { color:var(--pc-foreground); font-size:11px; font-weight:730; }
        .co-history-note { color:var(--pc-muted-foreground); font-size:9px; }
        .co-history { border-top:1px solid var(--pc-border); }
        .co-past-row { min-height:39px; display:flex; align-items:center; justify-content:space-between; gap:8px; border-bottom:1px solid rgba(220,240,222,.08); color:#d5dfd7; font-size:11px; font-weight:600; }
        .co-past-name { min-width:0; display:flex; align-items:center; gap:8px; }
        .co-past-name span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .co-check { color:#8ec99d; flex:0 0 auto; }
        .co-played { color:#91a296; font-size:9px; }
        @media(max-width:360px) { .co-name{font-size:20px}.co-total{gap:6px;padding-left:3px}.co-total + .co-total{padding-left:9px}.co-total-number{font-size:17px} }
      `}</style>
      <section className="compact-overview" aria-label="Team overview">
        <div className="co-identity">
          <div className="co-kicker">Team overview</div>
          <h2 className="co-name">Northstar U12 Blue</h2>
          <div className="co-season"><CalendarDays size={13} /><span>NSC · Fall 2026</span></div>
        </div>

        <section className="co-fixture" aria-label="Scheduled match">
          <div className="co-fixture-mark"><ClipboardList size={17} /></div>
          <div className="co-fixture-copy">
            <div className="co-fixture-meta">Match 4 <span className="dot" /> <Clock3 size={11} /> Scheduled</div>
            <div className="co-opponent">vs East Ridge FC</div>
          </div>
          <ChevronRight className="co-chevron" size={16} />
        </section>

        <section className="co-totals" aria-label="Team totals">
          <div className="co-total">
            <Users className="co-total-icon" size={17} />
            <div><div className="co-total-number">14</div><div className="co-total-label">Roster players</div></div>
          </div>
          <div className="co-total">
            <CalendarDays className="co-total-icon" size={17} />
            <div><div className="co-total-number">4</div><div className="co-total-label">Matches total</div><div className="co-season-record">3 played · 1 scheduled</div></div>
          </div>
        </section>

        <section aria-label="Previous matches">
          <div className="co-history-head"><span className="co-history-title">Previous matches</span><span className="co-history-note">3 played</span></div>
          <div className="co-history">
            <div className="co-past-row"><span className="co-past-name"><Check className="co-check" size={13} /><span>Cedar Valley United</span></span><span className="co-played">Played</span></div>
            <div className="co-past-row"><span className="co-past-name"><Check className="co-check" size={13} /><span>River Town SC</span></span><span className="co-played">Played</span></div>
            <div className="co-past-row"><span className="co-past-name"><Check className="co-check" size={13} /><span>Pine Hill FC</span></span><span className="co-played">Played</span></div>
          </div>
        </section>
      </section>
    </TeamOverviewFrame>
  );
}
