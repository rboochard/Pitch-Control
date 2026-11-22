import { ArrowDownRight, ArrowRight, CalendarDays, Check, ChevronDown, Clock3, Flag, Folder, Grid2X2, Plus, Settings, Users } from "lucide-react";
import type { ReactNode } from "react";

const groups = [
  { name: "Goalkeeper", positions: "GK", count: 1 },
  { name: "Defense", positions: "CB · LB · RB · LWB · RWB", count: 5 },
  { name: "Midfield", positions: "CDM · CM · CAM · LM · …", count: 4 },
  { name: "Forward", positions: "LW · RW · CF · ST", count: 4 },
];

const matches = [
  { opponent: "Cedar Valley United", score: "0–2", played: true },
  { opponent: "River Town SC", score: "1–1", played: true },
  { opponent: "Pine Hill FC", score: "3–1", played: true },
  { opponent: "East Ridge FC", played: false },
];

function CompactMockup() {
  return (
    <div className="frp-app frp-compact">
      <div className="frp-scroll-content">
        <header className="frp-app-header">
          <div><span className="frp-brand">PITCH CONTROL</span><h2>Teams</h2></div>
          <div className="frp-header-actions"><button className="frp-add"><Plus size={15} />Add team</button><Settings size={20} className="frp-muted-icon" /></div>
        </header>
        <div className="frp-context"><button><Folder size={14} /> NSC · N12B · Fall 2026 <ChevronDown size={13} /></button><button className="frp-stat-button"><span className="frp-bars">▮</span></button></div>
        <div className="frp-filter-row">
          <button><Grid2X2 size={13} />Club<ChevronDown size={12} /></button>
          <button><Flag size={13} />Team<ChevronDown size={12} /></button>
          <button><CalendarDays size={13} />Season<ChevronDown size={12} /></button>
        </div>
        <Identity compact />
        <Roster compact />
        <Season compact />
      </div>
      <BottomNav />
    </div>
  );
}

function Identity({ compact = false, wide = false }: { compact?: boolean; wide?: boolean }) {
  return <section className={`frp-card frp-identity${compact ? " is-compact" : ""}${wide ? " is-wide" : ""}`}>
    <div className="frp-identity-kicker">
      <span>Team overview</span>
      {!compact && <button className="frp-details"><ArrowRight size={12} />Details</button>}
    </div>
    <div className="frp-identity-body">
      <span className="frp-crest"><Flag size={19} /></span>
      <strong>Northstar U12 Blue</strong>
      <span className="frp-total"><b>14</b><small>players</small></span>
    </div>
    {compact && <button className="frp-details frp-compact-detail"><ArrowRight size={12} />Details</button>}
  </section>;
}

function Roster({ compact = false }: { compact?: boolean }) {
  return <section className={`frp-card frp-roster${compact ? " is-compact" : ""}`}>
    <header className="frp-section-head">
      <div className="frp-section-title"><span className="frp-icon"><Users size={15} /></span><h3>Roster</h3></div>
      <span className="frp-meta">14 players · 4 groups</span>
    </header>
    <div className="frp-group-grid">{groups.map((group) => <div className="frp-position" key={group.name}>
      <span><b>{group.name}</b><small>{group.positions}</small></span><strong>{group.count}</strong>
    </div>)}</div>
  </section>;
}

function Season({ compact = false }: { compact?: boolean }) {
  return <section className={`frp-card frp-season${compact ? " is-compact" : ""}`}>
    <header className="frp-season-head">
      <div className="frp-section-title"><span className="frp-icon frp-calendar-icon"><CalendarDays size={15} /></span><div><h3>Season snapshot</h3><p>Team–opponent scores</p></div></div>
      <div className="frp-record"><small>W–L–T</small><b>1–1–1</b></div>
    </header>
    <div className="frp-season-summary"><b>4 matches</b><span>3 played · 1 scheduled</span></div>
    <div className="frp-progress"><i /></div>
    <div className="frp-match-list">{matches.map((match) => <div className={`frp-match${match.played ? "" : " is-scheduled"}`} key={match.opponent}>
      <span className="frp-match-status">{match.played ? <Check size={12} /> : <Clock3 size={12} />}</span>
      <span className="frp-opponent">{match.opponent}</span>
      {match.played ? <b className="frp-score">{match.score}</b> : <span className="frp-scheduled">Scheduled</span>}
    </div>)}</div>
  </section>;
}

function BottomNav() {
  return <nav className="frp-bottom-nav"><span><Grid2X2 size={17} />Stats</span><span className="is-active"><Flag size={17} />Teams</span><span><Users size={17} />Roster</span><span><Grid2X2 size={17} />Lineup</span><span><Folder size={17} />Matches</span></nav>;
}

function UnfoldedMockup() {
  return <div className="frp-app frp-unfolded">
    <header className="frp-wide-header">
      <div className="frp-wide-title"><span className="frp-brand">PITCH CONTROL</span><h2>Teams</h2></div>
    <div className="frp-wide-controls"><button className="frp-add"><Plus size={15} />Add team</button><Settings size={19} className="frp-muted-icon" /></div>
    </header>
    <div className="frp-wide-filters"><button className="frp-context-wide"><Folder size={14} /> NSC · N12B · Fall 2026 <ChevronDown size={13} /></button><div className="frp-filter-cluster"><button><Grid2X2 size={13} /> Club <ChevronDown size={12} /></button><button><Flag size={13} /> Team <ChevronDown size={12} /></button><button><CalendarDays size={13} /> Season <ChevronDown size={12} /></button></div></div>
    <Identity wide />
    <div className="frp-wide-content">
      <Roster />
      <Season />
    </div>
    <BottomNav />
  </div>;
}

function Device({ kind, title, subtitle, className, children }: { kind: string; title: string; subtitle: string; className: string; children: ReactNode }) {
  return <article className={`frp-device ${className}`}>
    <header className="frp-device-label"><span className="frp-device-index">{kind}</span><div><h2>{title}</h2><p>{subtitle}</p></div><ArrowDownRight size={15} /></header>
    <div className="frp-hardware"><div className="frp-speaker" />{children}</div>
    <div className="frp-device-foot"><span>Northstar U12 Blue</span><span>Teams overview</span></div>
  </article>;
}

export function FoldResponsiveComparison() {
  return <main className="frp-page">
    <style>{`
      .frp-page {
        --ink:#e8f0e8; --muted:#9eafa1; --green:#82c99a; --green-soft:#294232;
        --screen:#111e16; --card:#1a2a20; --card-2:#23362a; --line:#394d3e; --gold:#d2bc7f;
        min-height:100vh; padding:34px clamp(18px,4vw,54px) 42px; color:#223629;
        background:#e8ece4; font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
      }
      .frp-page * { box-sizing:border-box; }
      .frp-review-head { display:flex; justify-content:space-between; align-items:flex-end; gap:20px; max-width:1450px; margin:0 auto 27px; }
      .frp-review-kicker { margin:0 0 8px; color:#687a6a; font-size:10px; font-weight:800; letter-spacing:.15em; text-transform:uppercase; }
      .frp-review-head h1 { margin:0; color:#203528; font-size:clamp(26px,3vw,37px); letter-spacing:-.055em; line-height:1; }
      .frp-review-head p { max-width:360px; margin:0; color:#647568; font-size:12px; line-height:1.55; }
      .frp-proposal-tag { display:inline-flex; align-items:center; gap:8px; margin-top:12px; padding:7px 10px; border:1px solid #c4d0c3; border-radius:7px; color:#506552; font-size:10px; font-weight:700; letter-spacing:.035em; }
      .frp-proposal-tag i { width:6px; height:6px; border-radius:50%; background:#b49a59; }
       .frp-comparison { display:grid; grid-template-columns:.84fr .84fr 1.28fr .76fr; gap:18px; align-items:start; max-width:1450px; margin:auto; }
      .frp-device { min-width:0; }
      .frp-device-label { min-height:50px; display:flex; align-items:center; gap:10px; margin:0 3px 10px; color:#738476; }
      .frp-device-label > svg { margin-left:auto; color:#91a092; }
      .frp-device-index { display:grid; width:26px; height:26px; flex:0 0 auto; place-items:center; border:1px solid #bdc9be; border-radius:50%; color:#617564; font-size:10px; font-weight:800; font-variant-numeric:tabular-nums; }
      .frp-device-label h2 { margin:0; color:#263b2c; font-size:13px; font-weight:750; letter-spacing:-.02em; }
      .frp-device-label p { margin:3px 0 0; color:#728175; font-size:10px; }
      .frp-hardware { position:relative; overflow:hidden; padding:10px 7px; border:1px solid #33443a; border-radius:25px; background:#17251b; box-shadow:0 12px 28px rgba(36,55,41,.13),inset 0 0 0 1px rgba(255,255,255,.035); }
      .frp-hardware:before { position:absolute; z-index:3; top:7px; left:50%; width:36px; height:4px; border-radius:4px; background:#304035; content:""; transform:translateX(-50%); }
      .frp-speaker { height:8px; }
      .frp-device-foot { display:flex; justify-content:space-between; gap:6px; padding:9px 4px 0; color:#78897a; font-size:9px; }
      .frp-app { position:relative; display:flex; flex-direction:column; min-height:572px; overflow:hidden; padding:15px 10px 0; border:1px solid #33473a; border-radius:17px; color:var(--ink); background:var(--screen); }
       .frp-scroll-content { min-height:0; flex:1; overflow-y:auto; scrollbar-width:none; }
       .frp-scroll-content::-webkit-scrollbar { display:none; }
      .frp-compact { min-height:572px; }
      .frp-app-header { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; }
      .frp-brand { color:#8dbb98; font-size:8px; font-weight:800; letter-spacing:.16em; }
      .frp-app-header h2,.frp-wide-title h2 { margin:2px 0 0; color:var(--ink); font-size:24px; font-weight:780; letter-spacing:-.045em; line-height:1; }
      .frp-header-actions { display:flex; align-items:center; gap:11px; }
      .frp-add { display:flex; min-height:34px; align-items:center; justify-content:center; gap:5px; padding:0 10px; border:0; border-radius:12px; color:#17271b; background:var(--green); font-size:10px; font-weight:760; white-space:nowrap; }
      .frp-muted-icon { color:#9eafa1; }
      .frp-context { display:flex; gap:6px; margin-bottom:10px; }
      .frp-context button,.frp-filter-row button,.frp-wide-filters button,.frp-context-wide { display:flex; min-width:0; min-height:36px; align-items:center; justify-content:center; gap:6px; padding:0 8px; border:1px solid var(--line); border-radius:11px; color:var(--ink); background:var(--card); font-size:9px; font-weight:700; white-space:nowrap; }
      .frp-context button:first-child { flex:1; justify-content:flex-start; overflow:hidden; text-overflow:ellipsis; }
      .frp-context button svg:first-child { flex:0 0 auto; color:#b1c0b3; }
      .frp-context button svg:last-child { flex:0 0 auto; color:#93a596; }
      .frp-context .frp-stat-button { width:35px; flex:0 0 auto; color:var(--green); }
      .frp-bars { font-size:13px; transform:rotate(180deg); }
      .frp-filter-row { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin-bottom:10px; }
      .frp-filter-row button { min-height:34px; gap:4px; padding:0 4px; font-size:8px; }
      .frp-filter-row svg { flex:0 0 auto; color:#abbcaf; }
      .frp-card { min-width:0; border:1px solid var(--line); border-radius:15px; background:var(--card); }
      .frp-identity { padding:11px 12px; background:linear-gradient(112deg,#24392b 0%,var(--card) 72%); }
      .frp-identity-kicker { display:flex; min-height:20px; align-items:center; justify-content:space-between; color:#a5b5a7; font-size:9px; font-weight:750; letter-spacing:.08em; text-transform:uppercase; }
      .frp-details { display:flex; min-height:28px; align-items:center; justify-content:center; gap:4px; padding:0 7px; border:1px solid var(--line); border-radius:8px; color:var(--green); background:var(--card-2); font-size:9px; font-weight:680; }
      .frp-identity-body { display:flex; align-items:center; gap:9px; }
      .frp-crest { display:grid; width:36px; height:36px; flex:0 0 auto; place-items:center; border:1px solid #54745d; border-radius:11px; color:#a5d6ae; background:#2b4433; }
      .frp-identity-body > strong { min-width:0; flex:1; overflow:hidden; color:var(--ink); font-size:14px; font-weight:770; letter-spacing:-.03em; text-overflow:ellipsis; white-space:nowrap; }
      .frp-total { display:flex; min-width:44px; flex-direction:column; align-items:center; padding-left:9px; border-left:1px solid var(--line); }
      .frp-total b { color:#dceddc; font-size:18px; line-height:19px; font-variant-numeric:tabular-nums; }
      .frp-total small { margin-top:2px; color:var(--muted); font-size:8px; }
      .frp-compact-detail { display:none; }
      .frp-roster,.frp-season { padding:10px; }
      .frp-roster { margin-top:9px; }
      .frp-section-head,.frp-season-head { display:flex; align-items:center; justify-content:space-between; gap:7px; }
      .frp-section-title { display:flex; min-width:0; align-items:center; gap:7px; }
      .frp-icon { display:grid; width:26px; height:26px; flex:0 0 auto; place-items:center; border-radius:8px; color:#a3d5ad; background:#2a4031; }
      .frp-section-title h3 { margin:0; color:var(--ink); font-size:11px; font-weight:740; letter-spacing:-.015em; }
      .frp-section-title p { margin:2px 0 0; color:var(--muted); font-size:8px; }
      .frp-meta { color:#91a394; font-size:8px; white-space:nowrap; }
      .frp-group-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin-top:8px; }
      .frp-position { display:flex; min-width:0; min-height:39px; align-items:center; justify-content:space-between; gap:6px; padding:5px 7px; border:1px solid #334439; border-radius:9px; background:rgba(48,69,54,.34); }
      .frp-position > span { display:flex; min-width:0; flex-direction:column; gap:2px; }
      .frp-position b { overflow:hidden; color:#e5ece4; font-size:9px; font-weight:680; text-overflow:ellipsis; white-space:nowrap; }
      .frp-position small { overflow:hidden; color:#91a394; font-size:7px; text-overflow:ellipsis; white-space:nowrap; }
      .frp-position > strong { display:grid; width:21px; height:21px; flex:0 0 auto; place-items:center; border-radius:7px; color:#dceddc; background:#314538; font-size:10px; font-variant-numeric:tabular-nums; }
      .frp-season { margin-top:9px; background:linear-gradient(145deg,rgba(129,201,151,.045),transparent 42%),#1b2a20; }
      .frp-calendar-icon { color:#b9c7b5; background:#303d31; }
      .frp-record { display:flex; flex:0 0 auto; flex-direction:column; align-items:center; gap:2px; padding:4px 7px; border:1px solid #47644d; border-radius:8px; background:rgba(128,198,148,.09); }
      .frp-record small { color:#a6bdab; font-size:7px; font-weight:750; letter-spacing:.1em; }
      .frp-record b { color:#dceddc; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; line-height:14px; }
      .frp-season-summary { display:flex; align-items:center; justify-content:space-between; gap:6px; margin:8px 0 5px; color:#aebdaf; font-size:8px; }
      .frp-season-summary b { color:#dce9dc; font-size:9px; }
      .frp-progress { height:3px; overflow:hidden; margin-bottom:4px; border-radius:4px; background:#344538; }
      .frp-progress i { display:block; width:75%; height:100%; border-radius:inherit; background:#85c596; }
      .frp-match { display:flex; min-height:29px; align-items:center; gap:6px; border-bottom:1px solid rgba(162,177,165,.1); }
      .frp-match:last-child { border-bottom:0; }
      .frp-match-status { display:grid; width:16px; height:16px; flex:0 0 auto; place-items:center; border:1px solid #44644c; border-radius:50%; color:#a5d7ae; background:#23392a; }
      .frp-match.is-scheduled .frp-match-status { border-color:#665a3c; color:var(--gold); background:#302f22; }
      .frp-opponent { min-width:0; flex:1; overflow:hidden; color:#e2ebe3; font-size:8px; font-weight:580; text-overflow:ellipsis; white-space:nowrap; }
      .frp-score { min-width:27px; color:#dce9dc; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:9px; text-align:right; }
      .frp-scheduled { color:#c4b278; font-size:8px; white-space:nowrap; }
      .frp-bottom-nav { display:grid; grid-template-columns:repeat(5,1fr); min-height:58px; align-items:center; margin: auto -10px 0; border-top:1px solid var(--line); background:#17271d; }
      .frp-bottom-nav span { display:flex; flex-direction:column; align-items:center; gap:4px; color:#9eafa1; font-size:8px; font-weight:650; }
      .frp-bottom-nav .is-active { color:var(--green); }
      .frp-device-cover .frp-hardware { padding:10px 6px; border-radius:29px; }
       .frp-device-cover .frp-app { min-height:0; aspect-ratio:1248 / 1972; padding-right:8px; padding-left:8px; border-radius:21px; }
      .frp-device-cover .frp-app-header h2 { font-size:22px; }
      .frp-device-split .frp-hardware { padding:8px 5px; border-radius:23px; }
      .frp-device-split .frp-app { min-height:572px; padding:13px 7px 0; border-radius:17px; }
      .frp-device-split .frp-app-header { align-items:flex-start; }
      .frp-device-split .frp-brand { font-size:7px; }
      .frp-device-split .frp-app-header h2 { font-size:19px; }
      .frp-device-split .frp-add { width:27px; min-height:28px; overflow:hidden; padding:0; font-size:0; }
      .frp-device-split .frp-add svg { flex:0 0 auto; }
      .frp-device-split .frp-header-actions { gap:6px; }
      .frp-device-split .frp-muted-icon { width:16px; }
      .frp-device-split .frp-context button { min-height:32px; padding:0 5px; font-size:7px; }
      .frp-device-split .frp-filter-row { gap:3px; }
      .frp-device-split .frp-filter-row button { min-height:31px; gap:2px; font-size:7px; }
      .frp-device-split .frp-meta { font-size:7px; }
      .frp-device-split .frp-position { padding-right:4px; padding-left:4px; }
      .frp-device-split .frp-position b { font-size:8px; }
      .frp-device-split .frp-position small { font-size:6px; }
      .frp-device-split .frp-season-summary { font-size:7px; }
      .frp-device-split .frp-opponent { font-size:7px; }
       .frp-unfolded { min-height:0; aspect-ratio:1848 / 2448; padding:16px 16px 0; }
      .frp-wide-header { display:flex; align-items:flex-end; justify-content:space-between; gap:32px; margin-bottom:11px; }
      .frp-wide-title h2 { font-size:25px; }
      .frp-wide-controls { display:flex; align-items:center; gap:10px; }
      .frp-context-wide { min-width:198px; justify-content:flex-start; }
      .frp-wide-filters { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); align-items:center; gap:30px; margin-bottom:11px; }
      .frp-filter-cluster { display:grid; min-width:0; grid-template-columns:repeat(3,minmax(0,1fr)); gap:4px; }
      .frp-filter-cluster button { width:100%; min-width:0; overflow:hidden; gap:2px; padding:0 3px; justify-content:center; font-size:7px; }
      .frp-wide-filters button { min-width:112px; min-height:34px; justify-content:space-between; padding:0 9px; }
       .frp-unfolded > .frp-identity { width:100%; margin-bottom:11px; }
       .frp-unfolded > .frp-identity.is-wide .frp-identity-body { justify-content:flex-start; }
       .frp-unfolded > .frp-identity.is-wide .frp-identity-body > strong { flex:0 1 auto; max-width:calc(50% - 60px); margin-right:auto; }
       .frp-wide-content { display:grid; grid-template-columns:1fr 1.12fr; gap:40px; }
      .frp-wide-content .frp-roster,.frp-wide-content .frp-season { margin:0; padding:13px; }
       .frp-wide-content .frp-group-grid { grid-template-columns:1fr; }
       .frp-wide-content .frp-roster .frp-section-head { align-items:flex-start; flex-direction:column; gap:4px; }
      .frp-wide-content .frp-section-title h3 { font-size:13px; }
      .frp-wide-content .frp-meta { font-size:9px; }
      .frp-wide-content .frp-position { min-height:52px; padding:7px 9px; }
      .frp-wide-content .frp-position b { font-size:10px; }
      .frp-wide-content .frp-position small { font-size:8px; }
      .frp-wide-content .frp-position > strong { width:24px; height:24px; font-size:11px; }
      .frp-wide-content .frp-season-summary { font-size:9px; }
      .frp-wide-content .frp-season-summary b { font-size:10px; }
      .frp-wide-content .frp-match { min-height:36px; gap:8px; }
      .frp-wide-content .frp-opponent { font-size:10px; }
      .frp-wide-content .frp-score { font-size:11px; }
      .frp-wide-content .frp-scheduled { font-size:9px; }
      .frp-wide-content .frp-bottom-nav { display:none; }
      .frp-unfolded > .frp-bottom-nav { grid-template-columns:minmax(0,1fr) minmax(0,1fr) 26px repeat(3,minmax(0,1fr)); }
      .frp-device-unfolded .frp-hardware { padding:9px; border-radius:27px; }
      .frp-device-unfolded .frp-app { border-radius:18px; }
      .frp-device-unfolded .frp-hardware:after { position:absolute; z-index:1; top:19px; bottom:19px; left:50%; width:1px; background:linear-gradient(transparent,rgba(205,218,206,.26) 10%,rgba(205,218,206,.26) 90%,transparent); content:""; pointer-events:none; }
      @media (max-width:1080px) {
        .frp-comparison { grid-template-columns:repeat(2,minmax(0,1fr)); gap:24px 18px; }
        .frp-device-cover { max-width:320px; }
        .frp-device-unfolded { grid-column:1/-1; }
        .frp-device-unfolded .frp-hardware { max-width:900px; margin:auto; }
        .frp-device-split { max-width:320px; }
      }
      @media (max-width:650px) {
        .frp-page { padding:25px 16px 32px; }
        .frp-review-head { display:block; margin-bottom:20px; }
        .frp-review-head p { margin-top:12px; }
        .frp-comparison { grid-template-columns:minmax(0,1fr); gap:23px; max-width:410px; }
        .frp-device,.frp-device-cover,.frp-device-split,.frp-device-unfolded { width:100%; max-width:none; grid-column:auto; }
        .frp-device-cover { width:min(100%,350px); justify-self:center; }
        .frp-device-split { width:min(100%,350px); justify-self:center; }
         .frp-device-unfolded .frp-app { min-height:0; }
         .frp-device-unfolded .frp-wide-content { gap:9px; }
        .frp-device-unfolded .frp-wide-content .frp-roster,.frp-device-unfolded .frp-wide-content .frp-season { padding:9px; }
        .frp-device-unfolded .frp-wide-content .frp-position { min-height:45px; padding:5px; }
        .frp-device-unfolded .frp-wide-content .frp-position b { font-size:8px; }
        .frp-device-unfolded .frp-wide-content .frp-position small { font-size:6px; }
        .frp-device-unfolded .frp-wide-content .frp-meta { font-size:7px; }
        .frp-device-unfolded .frp-wide-content .frp-opponent { font-size:8px; }
        .frp-device-unfolded .frp-wide-header { align-items:center; }
        .frp-device-unfolded .frp-context-wide { min-width:0; min-height:30px; padding:0 6px; font-size:7px; }
        .frp-device-unfolded .frp-wide-controls { gap:5px; }
        .frp-device-unfolded .frp-wide-controls .frp-add { min-height:30px; padding:0 7px; font-size:8px; }
        .frp-device-unfolded .frp-wide-controls > svg { display:none; }
        .frp-device-unfolded .frp-wide-title h2 { font-size:21px; }
        .frp-device-unfolded .frp-wide-filters { gap:18px; }
        .frp-device-unfolded .frp-wide-filters button { min-width:0; flex:1; min-height:31px; padding:0 5px; font-size:7px; }
        .frp-device-unfolded .frp-wide-content .frp-match { gap:5px; }
        .frp-device-unfolded .frp-wide-content .frp-record { padding:3px 5px; }
      }
      @media (prefers-reduced-motion:no-preference) {
        .frp-device { animation:frp-enter .5s cubic-bezier(.2,.75,.25,1) both; }
        .frp-device:nth-child(2) { animation-delay:.06s; }
        .frp-device:nth-child(3) { animation-delay:.12s; }
        .frp-device:nth-child(4) { animation-delay:.18s; }
        @keyframes frp-enter { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
      }
    `}</style>
    <header className="frp-review-head">
      <div><p className="frp-review-kicker">Pitch Control · responsive review</p><h1>One team. Four screens.</h1><span className="frp-proposal-tag"><i /> Wider layouts are proposals, not shipped UI</span></div>
      <p>Same team overview, fitted to four real viewing conditions. Compact phone layouts stay familiar; the unfolded view uses width without crowding the hinge.</p>
    </header>
    <section className="frp-comparison" aria-label="Teams overview responsive comparison">
      <Device kind="01" title="S23 Ultra" subtitle="Current · phone-width baseline" className="frp-device-current">
        <div className="frp-reference-shot"><img src="/__mockup/images/fold-responsive-preview/teams-phone-current.jpg" alt="Current Pitch Control Teams screen on a phone" /></div>
      </Device>
      <Device kind="02" title="Fold8 cover" subtitle="5.5 in · 1,248 × 1,972 px" className="frp-device-cover"><CompactMockup /></Device>
      <Device kind="03" title="Fold8 unfolded" subtitle="7.6 in · 1,848 × 2,448 px" className="frp-device-unfolded"><UnfoldedMockup /></Device>
      <Device kind="04" title="Split screen" subtitle="Compact · narrow window" className="frp-device-split"><CompactMockup /></Device>
    </section>
    <style>{`
      .frp-reference-shot { overflow:hidden; border:1px solid #33473a; border-radius:18px; background:#111e16; }
      .frp-reference-shot img { display:block; width:100%; height:auto; }
      .frp-device-current .frp-hardware { padding:0; border-radius:28px; }
      .frp-device-current .frp-hardware:before { display:none; }
      .frp-device-current .frp-speaker { display:none; }
      .frp-device-current .frp-device-foot { padding-right:4px; padding-left:4px; }
      @media (max-width:1080px) { .frp-device-current { max-width:320px; } }
      @media (max-width:650px) { .frp-device-current { width:min(100%,350px); max-width:none; justify-self:center; } }
    `}</style>
  </main>;
}
