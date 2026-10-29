import React from "react";

const colors = {
  ink: "#193a32",
  field: "#244b3e",
  cream: "#f4efd9",
  paper: "#e8e1c9",
  navy: "#1d2f4d",
  gold: "#c6a969",
  pale: "#dce4cf",
};

function CrestMark({ compact = false }: { compact?: boolean }) {
  const id = compact ? "crest-compact" : "crest-full";
  return (
    <svg viewBox="0 0 256 256" role="img" aria-label="Pitch Control athletic crest">
      <defs>
        <clipPath id={`${id}-shield`}>
          <path d="M43 35Q43 28 51 28H205Q213 28 213 35V135Q213 183 128 226Q43 183 43 135Z" />
        </clipPath>
      </defs>
      <path d="M34 25H222V136Q222 193 128 237Q34 193 34 136Z" fill={colors.gold} />
      <path d="M42 32H214V135Q214 185 128 226Q42 185 42 135Z" fill={colors.cream} />
      <path d="M49 39H207V134Q207 179 128 217Q49 179 49 134Z" fill={colors.ink} />
      <g clipPath={`url(#${id}-shield)`} opacity={compact ? 0.38 : 0.62}>
        <path d="M68 47V197M188 47V197M68 122H188" fill="none" stroke={colors.pale} strokeWidth="2.3" />
        {!compact && (
          <>
            <path d="M90 47V75H166V47M90 197V169H166V197" fill="none" stroke={colors.pale} strokeWidth="2.3" />
            <circle cx="128" cy="122" r="23" fill="none" stroke={colors.pale} strokeWidth="2.3" />
            <circle cx="128" cy="122" r="2.7" fill={colors.pale} />
          </>
        )}
      </g>
      <path d="M49 39H207V134Q207 179 128 217Q49 179 49 134Z" fill="none" stroke={colors.cream} strokeWidth="2.5" />
      <path d="M54 54H202V83H54Z" fill={colors.navy} />
      <path d="M54 54H202V83" fill="none" stroke={colors.gold} strokeWidth="1.5" />
      <text
        x="128"
        y="76"
        textAnchor="middle"
        fill={colors.cream}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize={compact ? "25" : "26"}
        letterSpacing="-2.2"
      >
        PC
      </text>
      {!compact && (
        <>
          <path d="M74 94H182" stroke={colors.gold} strokeWidth="1.4" />
          <path d="M109 191L128 200L147 191" fill="none" stroke={colors.gold} strokeWidth="1.6" />
        </>
      )}
    </svg>
  );
}

function RoundelMark() {
  return (
    <svg viewBox="0 0 256 256" role="img" aria-label="Compact Pitch Control roundel crest">
      <circle cx="128" cy="128" r="117" fill={colors.gold} />
      <circle cx="128" cy="128" r="109" fill={colors.ink} />
      <circle cx="128" cy="128" r="98" fill="none" stroke={colors.cream} strokeWidth="3" />
      <path d="M52 63V193M204 63V193M52 128H204" fill="none" stroke={colors.pale} strokeWidth="3" opacity=".42" />
      <circle cx="128" cy="128" r="24" fill="none" stroke={colors.pale} strokeWidth="3" opacity=".42" />
      <path d="M57 78H199V112H57Z" fill={colors.navy} stroke={colors.gold} strokeWidth="2" />
      <text x="128" y="106" textAnchor="middle" fill={colors.cream} fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="39" letterSpacing="-3">PC</text>
    </svg>
  );
}

function ReadCheckMark() {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="48 pixel PC monogram legibility check">
      <path d="M7 5H41V25Q41 35 24 44Q7 35 7 25Z" fill={colors.gold} />
      <path d="M9 7H39V25Q39 33.5 24 41.5Q9 33.5 9 25Z" fill={colors.ink} stroke={colors.cream} strokeWidth="1" />
      <path d="M12 9V35M36 9V35M12 25H36" stroke={colors.pale} strokeWidth="1" opacity=".45" />
      <path d="M10 14H38V27H10Z" fill={colors.navy} stroke={colors.gold} strokeWidth=".7" />
      <text x="24" y="24" textAnchor="middle" fill={colors.cream} fontFamily="Georgia, 'Times New Roman', serif" fontSize="13.5" fontWeight="700" letterSpacing="-1.1">PC</text>
    </svg>
  );
}

function PreviewTile({
  label,
  note,
  children,
  className = "",
}: {
  label: string;
  note: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`ac-preview ${className}`}>
      <div className="ac-device">{children}</div>
      <div className="ac-context">{label}</div>
      <div className="ac-context-note">{note}</div>
    </div>
  );
}

export function AthleticCrest() {
  return (
    <main className="ac-board">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap');
        * { box-sizing: border-box; }
        .ac-board {
          min-height: 100vh; padding: clamp(26px, 5vw, 62px);
          background: #e8e1c9; color: #193a32;
          font-family: 'DM Sans', sans-serif;
          background-image: radial-gradient(rgba(25,58,50,.06) .65px, transparent .65px);
          background-size: 8px 8px;
        }
        .ac-shell { max-width: 1120px; margin: 0 auto; }
        .ac-kicker { display:flex; align-items:center; gap:10px; text-transform:uppercase; letter-spacing:.18em; font-size:10px; font-weight:700; color:#587067; }
        .ac-kicker:before { content:""; width:24px; height:2px; background:#c6a969; }
        .ac-heading { margin:15px 0 8px; font:700 clamp(34px,5vw,56px)/1 'Playfair Display', Georgia, serif; letter-spacing:-.045em; color:#193a32; }
        .ac-deck { margin:0; color:#65766c; font-size:14px; letter-spacing:.01em; }
        .ac-rule { height:1px; background:rgba(25,58,50,.18); margin:32px 0 27px; }
        .ac-stage { display:grid; grid-template-columns:minmax(0,1fr) 255px; gap:22px; align-items:stretch; }
        .ac-main-card, .ac-read-card { background:rgba(248,245,231,.76); border:1px solid rgba(25,58,50,.14); border-radius:5px; }
        .ac-main-card { padding:26px 30px 25px; }
        .ac-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; }
        .ac-index { color:#b19453; font:700 11px 'DM Sans',sans-serif; letter-spacing:.16em; }
        .ac-card-title { margin:5px 0 0; font:600 23px/1.15 'Playfair Display', Georgia, serif; color:#193a32; }
        .ac-tag { border:1px solid #c6a969; color:#6f5d34; padding:7px 9px; font-size:9px; letter-spacing:.12em; text-transform:uppercase; white-space:nowrap; }
        .ac-devices { display:flex; align-items:flex-end; justify-content:center; gap:clamp(28px,8vw,92px); padding:25px 0 17px; }
        .ac-preview { display:flex; flex-direction:column; align-items:center; min-width:120px; }
        .ac-device { width:190px; height:190px; display:grid; place-items:center; border-radius:43px; background:#193a32; box-shadow:0 13px 25px rgba(25,58,50,.14), inset 0 0 0 1px rgba(255,255,255,.1); }
        .ac-device svg { width:100%; height:100%; display:block; }
        .ac-preview.watch .ac-device { width:144px; height:144px; border-radius:50%; background:#193a32; box-shadow:0 11px 22px rgba(25,58,50,.14), inset 0 0 0 1px rgba(255,255,255,.13); }
        .ac-context { margin-top:15px; font-size:11px; font-weight:700; color:#193a32; letter-spacing:.04em; }
        .ac-context-note { margin-top:4px; font-size:10px; color:#7b887c; }
        .ac-tradeoff { border-top:1px solid rgba(25,58,50,.14); margin-top:10px; padding-top:14px; font-size:12px; line-height:1.5; color:#586c60; }
        .ac-tradeoff strong { color:#193a32; font-weight:700; }
        .ac-read-card { padding:23px 21px; display:flex; flex-direction:column; }
        .ac-read-label { font-size:10px; font-weight:700; letter-spacing:.15em; text-transform:uppercase; color:#718177; }
        .ac-read-title { margin:8px 0 18px; font:600 19px/1.15 'Playfair Display', Georgia, serif; }
        .ac-read-row { margin:auto 0; display:flex; align-items:center; gap:15px; }
        .ac-48 { width:48px; height:48px; flex:none; border-radius:11px; overflow:hidden; background:#193a32; box-shadow:0 5px 12px rgba(25,58,50,.16); }
        .ac-48 svg { display:block; width:100%; height:100%; }
        .ac-read-copy { font-size:11px; line-height:1.5; color:#65766c; }
        .ac-read-copy b { display:block; font-size:12px; color:#193a32; }
        .ac-read-foot { margin-top:20px; padding-top:13px; border-top:1px solid rgba(25,58,50,.14); font-size:10px; color:#7b887c; line-height:1.5; }
        .ac-footer { margin-top:24px; display:flex; align-items:center; justify-content:space-between; color:#7b887c; font-size:9px; letter-spacing:.12em; text-transform:uppercase; }
        .ac-footer-mark { display:flex; align-items:center; gap:8px; }
        .ac-dot { width:6px; height:6px; border-radius:50%; background:#c6a969; }
        @media (max-width:720px) {
          .ac-board { padding:25px 18px; }
          .ac-stage { grid-template-columns:1fr; }
          .ac-main-card { padding:22px 17px 20px; }
          .ac-devices { gap:23px; }
          .ac-device { width:min(39vw,164px); height:min(39vw,164px); border-radius:32px; }
          .ac-preview.watch .ac-device { width:min(30vw,126px); height:min(30vw,126px); }
          .ac-read-card { min-height:160px; }
          .ac-read-row { margin:17px 0 0; }
          .ac-read-foot { margin-top:auto; }
        }
      `}</style>
      <div className="ac-shell">
        <div className="ac-kicker">Pitch Control · Identity exploration</div>
        <h1 className="ac-heading">Athletic Crest</h1>
        <p className="ac-deck">A club mark built from the geometry of the game.</p>
        <div className="ac-rule" />
        <section className="ac-stage" aria-label="Athletic crest launcher icon comparison">
          <article className="ac-main-card">
            <div className="ac-card-head">
              <div>
                <div className="ac-index">HYPOTHESIS B / 03</div>
                <h2 className="ac-card-title">The field becomes the badge.</h2>
              </div>
              <div className="ac-tag">Structured · Collegiate</div>
            </div>
            <div className="ac-devices">
              <PreviewTile label="Phone launcher" note="Full shield · field architecture">
                <CrestMark />
              </PreviewTile>
              <PreviewTile label="Wear OS launcher" note="Round mask · essential lines" className="watch">
                <RoundelMark />
              </PreviewTile>
            </div>
            <div className="ac-tradeoff"><strong>Tradeoff:</strong> stronger team heritage and a more memorable silhouette, with the shield’s extra framing giving up a little field visibility.</div>
          </article>
          <aside className="ac-read-card" aria-label="48 pixel legibility check">
            <div className="ac-read-label">Small-size test</div>
            <div className="ac-read-title">The 48px read</div>
            <div className="ac-read-row">
              <div className="ac-48"><ReadCheckMark /></div>
              <div className="ac-read-copy"><b>PC stays first.</b>Pitch lines recede; the monogram holds.</div>
            </div>
            <div className="ac-read-foot">The same cream, deep green and navy mark is tuned for a tight launcher crop.</div>
          </aside>
        </section>
        <div className="ac-footer">
          <div className="ac-footer-mark"><span className="ac-dot" /> One mark · two masks</div>
          <div>Vector study / PC</div>
        </div>
      </div>
    </main>
  );
}
