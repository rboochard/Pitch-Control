import React from "react";

function RoundelMark({ size = 240, simplified = false }: { size?: number; simplified?: boolean }) {
  const id = simplified ? "wear" : "phone";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      role="img"
      aria-label="Pitch Control roundel with PC monogram and pitch lines"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <circle cx="128" cy="128" r="112" />
        </clipPath>
      </defs>
      <circle cx="128" cy="128" r="124" fill="#0e3029" />
      <circle cx="128" cy="128" r="116" fill="#f5efdf" />
      <circle cx="128" cy="128" r="108" fill="#17624b" />
      <g clipPath={`url(#${id}-clip)`}>
        <circle cx="128" cy="128" r="91" fill="#f5efdf" />
        <circle cx="128" cy="128" r="84" fill="none" stroke="#17624b" strokeWidth="2.5" />
        <g
          fill="none"
          stroke="#17624b"
          strokeWidth={simplified ? "4.5" : "3.3"}
          strokeLinecap="round"
          opacity=".92"
        >
          <path d="M78 88h100v80H78z" />
          <path d="M78 128h100" />
          <circle cx="128" cy="128" r="19" />
          {!simplified && <path d="M88 88v15h18V88M168 88v15h-18V88M88 168v-15h18v15M168 168v-15h-18v15" />}
        </g>
        <circle cx="128" cy="128" r="43" fill="#f5efdf" />
        <text
          x="128"
          y="143"
          textAnchor="middle"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontSize={simplified ? "55" : "52"}
          fontWeight="700"
          letterSpacing="-5"
          fill="#102a43"
        >
          PC
        </text>
      </g>
      <circle cx="128" cy="128" r="116" fill="none" stroke="#0e3029" strokeWidth="3" />
      <circle cx="128" cy="128" r="108" fill="none" stroke="#d5c8a6" strokeWidth="1.5" />
    </svg>
  );
}

function LauncherTile({ wearable = false }: { wearable?: boolean }) {
  return (
    <div className={wearable ? "launcher wearable" : "launcher phone"}>
      <div className="launcher-mark">
        <RoundelMark size={wearable ? 164 : 174} simplified={wearable} />
      </div>
    </div>
  );
}

export function Roundel() {
  return (
    <main className="roundel-board">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .roundel-board {
          --paper: #f2eddf; --card: #fbf8ef; --ink: #173047; --green: #17624b;
          --deep: #0e3029; --muted: #777d70; --rule: #d8d2c2; --lime: #a7c879;
          min-height: 100vh; padding: 38px clamp(22px, 5vw, 72px) 42px;
          color: var(--ink); background: var(--paper);
          font-family: 'Manrope', sans-serif; overflow: hidden; position: relative;
        }
        .roundel-board:before {
          content: ""; position: fixed; inset: 0; pointer-events: none; opacity: .16;
          background-image: radial-gradient(#817a63 0.55px, transparent 0.55px);
          background-size: 6px 6px; z-index: 0;
        }
        .board-content { position: relative; z-index: 1; max-width: 1040px; margin: 0 auto; }
        .eyebrow, .micro, .context-label, .spec-label {
          font-family: 'DM Mono', monospace; text-transform: uppercase; letter-spacing: .14em;
        }
        .topline { display:flex; justify-content:space-between; align-items:center; padding-bottom: 20px; border-bottom:1px solid var(--rule); }
        .brandline { display:flex; align-items:center; gap:10px; color:var(--deep); font-size:12px; font-weight:800; letter-spacing:.13em; text-transform:uppercase; }
        .brand-dot { width:9px; height:9px; border-radius:50%; background:var(--green); box-shadow:0 0 0 4px #17624b1c; }
        .eyebrow { font-size:10px; color:var(--muted); }
        .intro { padding: 34px 0 25px; display:grid; grid-template-columns:1fr auto; gap:24px; align-items:end; }
        .kicker { margin:0 0 9px; color:var(--green); font-size:11px; font-weight:800; letter-spacing:.17em; text-transform:uppercase; }
        h1 { margin:0; font-size:clamp(34px, 5vw, 54px); line-height:.98; letter-spacing:-.065em; font-weight:800; }
        .intro p { margin:13px 0 0; color:#626e68; max-width:520px; font-size:14px; line-height:1.65; }
        .issue { align-self:start; text-align:right; color:var(--muted); font:10px/1.7 'DM Mono',monospace; letter-spacing:.12em; text-transform:uppercase; }
        .issue strong { display:block; color:var(--ink); font-size:12px; font-weight:500; }
        .concept-panel { display:grid; grid-template-columns:minmax(0, 1fr) 292px; background:var(--card); border:1px solid #ded8c8; border-radius:5px; overflow:hidden; box-shadow:0 18px 45px #1730470b; }
        .preview-side { padding:27px 32px 25px; border-right:1px solid var(--rule); }
        .section-heading { display:flex; align-items:center; justify-content:space-between; padding-bottom:17px; border-bottom:1px solid var(--rule); }
        .section-heading h2 { margin:0; font-size:12px; letter-spacing:.02em; font-weight:800; }
        .section-heading span { font:10px 'DM Mono',monospace; color:var(--muted); letter-spacing:.12em; text-transform:uppercase; }
        .launcher-row { display:flex; align-items:flex-end; justify-content:center; gap:clamp(34px, 8vw, 100px); padding:28px 0 21px; }
        .launcher-column { display:flex; flex-direction:column; align-items:center; gap:12px; }
        .launcher { display:grid; place-items:center; background:#e5dfce; position:relative; }
        .phone { width:224px; height:224px; border-radius:49px; background:linear-gradient(145deg,#194b3c,#0e3029); box-shadow:0 14px 25px #102a4320, inset 0 1px 0 #ffffff30; }
        .phone:after { content:""; position:absolute; inset:8px; border:1px solid #ffffff14; border-radius:42px; }
        .wearable { width:204px; height:204px; border-radius:50%; background:#102a43; box-shadow:0 14px 25px #102a4320, inset 0 0 0 1px #ffffff1d; }
        .launcher-mark { display:grid; place-items:center; line-height:0; }
        .context-label { font-size:9px; color:#62716a; font-weight:500; }
        .context-label b { color:var(--ink); font-weight:500; }
        .legend { display:flex; justify-content:center; gap:21px; margin-top:5px; color:#727b70; font:9px 'DM Mono',monospace; text-transform:uppercase; letter-spacing:.1em; }
        .legend span { display:flex; gap:7px; align-items:center; }
        .legend i { width:7px; height:7px; border-radius:50%; background:var(--green); }
        .legend span:last-child i { background:var(--ink); }
        .notes { padding:26px 23px; display:flex; flex-direction:column; }
        .concept-index { font:10px 'DM Mono',monospace; color:var(--green); letter-spacing:.16em; text-transform:uppercase; }
        .notes h3 { margin:15px 0 9px; font-size:22px; letter-spacing:-.055em; line-height:1.08; }
        .tradeoff { margin:0; font-size:12px; line-height:1.65; color:#64716b; }
        .mini-divider { height:1px; background:var(--rule); margin:22px 0 17px; }
        .spec-label { color:var(--muted); font-size:9px; margin-bottom:11px; }
        .read-row { display:flex; align-items:center; gap:13px; }
        .read-chip { width:48px; height:48px; border-radius:12px; background:#0e3029; display:grid; place-items:center; flex:none; box-shadow:0 4px 10px #0e302926; }
        .read-copy strong { display:block; font-size:11px; margin-bottom:3px; }
        .read-copy span { color:#748078; font:9px 'DM Mono',monospace; letter-spacing:.05em; }
        .read-caption { margin:12px 0 0; color:#788078; font-size:10px; line-height:1.5; }
        .footer { display:flex; justify-content:space-between; gap:20px; padding-top:16px; color:#838578; font:9px 'DM Mono',monospace; text-transform:uppercase; letter-spacing:.12em; }
        .footer b { color:var(--green); font-weight:500; }
        @media (max-width:760px) {
          .roundel-board { padding:24px 18px 28px; }
          .intro { grid-template-columns:1fr; gap:10px; padding:26px 0 20px; }
          .issue { text-align:left; display:flex; gap:8px; align-items:center; }
          .issue strong { display:inline; }
          .concept-panel { grid-template-columns:1fr; }
          .preview-side { padding:22px 16px 20px; border-right:0; border-bottom:1px solid var(--rule); }
          .phone { width:176px; height:176px; border-radius:40px; }
          .phone:after { inset:7px; border-radius:34px; }
          .phone .launcher-mark svg { width:140px; height:140px; }
          .wearable { width:164px; height:164px; }
          .wearable .launcher-mark svg { width:140px; height:140px; }
          .launcher-row { gap:28px; padding:24px 0 17px; }
          .notes { padding:22px 20px; }
        }
        @media (max-width:390px) {
          .phone { width:150px; height:150px; border-radius:35px; }
          .phone .launcher-mark svg,.wearable .launcher-mark svg { width:126px; height:126px; }
          .wearable { width:146px; height:146px; }
          .launcher-row { gap:18px; }
        }
      `}</style>
      <div className="board-content">
        <header className="topline">
          <div className="brandline"><span className="brand-dot" /> Pitch Control</div>
          <div className="eyebrow">Identity study&nbsp; / &nbsp;01—03</div>
        </header>

        <section className="intro">
          <div>
            <p className="kicker">Club badge / Concept C</p>
            <h1>Roundel + Field</h1>
            <p>A familiar team seal, sharpened into a compact mark. The pitch frames the monogram without competing with it.</p>
          </div>
          <div className="issue">Launcher explorations<strong>Phone + Wear OS</strong></div>
        </section>

        <section className="concept-panel" aria-label="Roundel icon comparison">
          <div className="preview-side">
            <div className="section-heading">
              <h2>One badge. Two distances.</h2>
              <span>Field-first / PC-led</span>
            </div>
            <div className="launcher-row">
              <div className="launcher-column">
                <LauncherTile />
                <div className="context-label"><b>PHONE</b> &nbsp;·&nbsp; rounded-square</div>
              </div>
              <div className="launcher-column">
                <LauncherTile wearable />
                <div className="context-label"><b>WEAR OS</b> &nbsp;·&nbsp; circular mask</div>
              </div>
            </div>
            <div className="legend">
              <span><i /> pitch boundary</span>
              <span><i /> PC monogram</span>
            </div>
          </div>
          <aside className="notes">
            <div className="concept-index">C / Roundel</div>
            <h3>A club mark<br />with a clear center.</h3>
            <p className="tradeoff">The ring makes it instantly badge-like; the watch version drops corner details so PC stays legible at a glance.</p>
            <div className="mini-divider" />
            <div className="spec-label">48 px / read check</div>
            <div className="read-row">
              <div className="read-chip"><RoundelMark size={42} simplified /></div>
              <div className="read-copy">
                <strong>Monogram holds</strong>
                <span>FIELD LINES REDUCED</span>
              </div>
            </div>
            <p className="read-caption">No curved lettering or micro-detail inside the mark.</p>
          </aside>
        </section>

        <footer className="footer">
          <span><b>Pitch Control</b> &nbsp;·&nbsp; Local-first coaching</span>
          <span>Badge study / 2025</span>
        </footer>
      </div>
    </main>
  );
}
