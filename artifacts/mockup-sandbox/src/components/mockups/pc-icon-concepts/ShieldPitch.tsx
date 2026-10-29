import React from "react";

const palette = {
  ink: "#142b3d",
  green: "#176b4a",
  bright: "#82b957",
  cream: "#f5efdc",
  paper: "#fbf8ef",
  muted: "#758177",
  line: "#ded8c7",
};

function ShieldMark({ wearable = false }: { wearable?: boolean }) {
  const shield = wearable
    ? "M50 7 C69 7 84 13 91 18 L88 61 C86 77 71 89 50 96 C29 89 14 77 12 61 L9 18 C16 13 31 7 50 7Z"
    : "M50 5 C69 5 85 11 92 17 L88 67 C86 81 72 91 50 98 C28 91 14 81 12 67 L8 17 C15 11 31 5 50 5Z";
  return (
    <svg viewBox="0 0 100 104" role="img" aria-label="Pitch Control shield monogram">
      <path d={shield} fill={palette.cream} stroke={palette.ink} strokeWidth="3.2" strokeLinejoin="round" />
      <path d={wearable ? "M16 24 Q50 9 84 24 L81 61 Q79 76 50 88 Q21 76 19 61Z" : "M15 22 Q50 8 85 22 L82 66 Q80 79 50 91 Q20 79 18 66Z"} fill={palette.green} />
      <g fill="none" stroke={palette.cream} strokeWidth={wearable ? "1.3" : "1.1"} opacity="0.66">
        <path d={wearable ? "M24 29H76V73H24Z M24 51H76" : "M22 27H78V75H22Z M22 51H78"} />
        <circle cx="50" cy="51" r={wearable ? "8.5" : "9"} />
      </g>
      <path d="M28 68V34H39Q48 34 48 43Q48 52 39 52H28" fill="none" stroke={palette.cream} strokeWidth={wearable ? "7" : "6.5"} strokeLinecap="square" strokeLinejoin="round" />
      <path d="M72 39Q67 34 60 34Q50 34 50 51Q50 68 60 68Q67 68 72 63" fill="none" stroke={palette.cream} strokeWidth={wearable ? "7" : "6.5"} strokeLinecap="square" strokeLinejoin="round" />
      <path d={wearable ? "M42 80H58" : "M42 82H58"} stroke={palette.bright} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <div className="sp-phoneIcon">
      <ShieldMark />
    </div>
  );
}

function WatchIcon() {
  return (
    <div className="sp-watchIcon">
      <svg viewBox="0 0 100 100" role="img" aria-label="Circular Wear OS shield icon">
        <defs>
          <clipPath id="wearClip"><circle cx="50" cy="50" r="48" /></clipPath>
        </defs>
        <g clipPath="url(#wearClip)">
          <circle cx="50" cy="50" r="50" fill={palette.green} />
          <circle cx="50" cy="50" r="47" fill={palette.cream} />
          <g transform="translate(4 4) scale(.92)">
            <ShieldMark wearable />
          </g>
        </g>
      </svg>
    </div>
  );
}

function TinyReadCheck() {
  return (
    <div className="sp-readCheck">
      <div className="sp-48"><ShieldMark wearable /></div>
      <div>
        <div className="sp-checkTitle">48 px read check</div>
        <p>PC remains the first read; the center circle survives as a quiet field cue.</p>
      </div>
    </div>
  );
}

export function ShieldPitch() {
  return (
    <main className="sp-board">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .sp-board { min-height: 100vh; padding: clamp(24px,5vw,62px); background: #e9e5d8; color: ${palette.ink}; font-family: 'Manrope', sans-serif; }
        .sp-sheet { max-width: 1120px; margin: 0 auto; border: 1px solid #d8d2c1; background: ${palette.paper}; box-shadow: 0 24px 70px rgba(35,47,38,.10); }
        .sp-top { padding: clamp(28px,5vw,54px) clamp(24px,5vw,58px) 34px; display:flex; justify-content:space-between; align-items:flex-start; gap:24px; border-bottom:1px solid ${palette.line}; }
        .sp-kicker, .sp-index, .sp-label, .sp-checkTitle { font-family:'DM Mono',monospace; text-transform:uppercase; letter-spacing:.12em; }
        .sp-kicker { color:${palette.green}; font-size:11px; margin:0 0 16px; }
        .sp-title { font-size:clamp(34px,5vw,58px); line-height:.98; letter-spacing:-.065em; font-weight:800; margin:0; }
        .sp-intro { margin:16px 0 0; max-width:500px; color:#68756d; font-size:14px; line-height:1.65; }
        .sp-issue { padding:9px 12px; border:1px solid ${palette.line}; font:11px 'DM Mono',monospace; color:${palette.muted}; white-space:nowrap; }
        .sp-content { padding: 32px clamp(24px,5vw,58px) 40px; }
        .sp-conceptHead { display:flex; align-items:center; gap:14px; margin-bottom:23px; }
        .sp-index { width:34px;height:34px; display:grid;place-items:center; border-radius:50%; background:${palette.green};color:${palette.cream};font-size:12px; }
        .sp-conceptHead h2 { font-size:19px; margin:0; letter-spacing:-.035em; }
        .sp-conceptHead span { font-size:12px; color:#839087; margin-left:auto; font-family:'DM Mono',monospace; text-transform:uppercase; letter-spacing:.08em; }
        .sp-previews { display:grid; grid-template-columns:minmax(0,1fr) 1px minmax(0,1fr); align-items:center; gap:clamp(24px,5vw,64px); }
        .sp-divider { height:202px; background:${palette.line}; }
        .sp-preview { display:flex; flex-direction:column; align-items:center; text-align:center; }
        .sp-iconStage { height:232px; display:flex; align-items:center; justify-content:center; width:100%; }
        .sp-phoneIcon { width:188px;height:188px;border-radius:42px;background:${palette.cream};display:grid;place-items:center;box-shadow:0 18px 34px rgba(26,48,37,.15),inset 0 0 0 1px rgba(20,43,61,.08); }
        .sp-phoneIcon svg { width:148px;height:154px; }
        .sp-watchIcon { width:190px;height:190px;border-radius:50%;background:${palette.green};padding:6px;box-shadow:0 18px 34px rgba(26,48,37,.18); }
        .sp-watchIcon svg { width:100%;height:100%;display:block; }
        .sp-label { font-size:10px; color:${palette.green}; margin:8px 0 7px; }
        .sp-preview h3 { margin:0; font-size:16px; letter-spacing:-.03em; }
        .sp-preview p { color:#829087; font-size:12px; margin:6px 0 0; }
        .sp-bottom { display:grid; grid-template-columns:1fr auto; align-items:center; gap:28px; border-top:1px solid ${palette.line}; padding:23px clamp(24px,5vw,58px) 28px; }
        .sp-trade { display:flex; align-items:flex-start; gap:12px; max-width:560px; }
        .sp-tradeMark { width:3px; min-height:38px; background:${palette.bright}; }
        .sp-trade p { margin:0; color:#52645a; font-size:13px; line-height:1.55; }
        .sp-trade strong { color:${palette.ink}; font-weight:800; }
        .sp-readCheck { display:flex; align-items:center; gap:12px; border-left:1px solid ${palette.line}; padding-left:24px; }
        .sp-48 { width:48px;height:48px;border-radius:11px; background:${palette.cream}; display:grid;place-items:center;box-shadow:inset 0 0 0 1px rgba(20,43,61,.1); flex:none; }
        .sp-48 svg { width:38px;height:40px; }
        .sp-checkTitle { font-size:9px; color:${palette.green}; margin-bottom:4px; }
        .sp-readCheck p { margin:0; max-width:190px; color:#7b877f; font-size:10px; line-height:1.45; }
        @media(max-width:660px) {
          .sp-top { flex-direction:column; }
          .sp-issue { align-self:flex-start; }
          .sp-content { padding-top:26px; }
          .sp-previews { gap:14px; }
          .sp-iconStage { height:176px; }
          .sp-phoneIcon,.sp-watchIcon { width:136px;height:136px; }
          .sp-phoneIcon { border-radius:31px; }
          .sp-phoneIcon svg { width:108px;height:112px; }
          .sp-divider { height:158px; }
          .sp-bottom { grid-template-columns:1fr; }
          .sp-readCheck { border-left:0; border-top:1px solid ${palette.line}; padding:18px 0 0; }
        }
      `}</style>
      <section className="sp-sheet">
        <header className="sp-top">
          <div>
            <p className="sp-kicker">Pitch Control / Identity study</p>
            <h1 className="sp-title">A badge for<br />the touchline.</h1>
            <p className="sp-intro">Shield + Field keeps the existing pitch language, then gives it a proper club identity: a confident PC monogram over a restrained halfway mark.</p>
          </div>
          <div className="sp-issue">CONCEPT A&nbsp; / &nbsp;SHIELD + FIELD</div>
        </header>
        <section className="sp-content">
          <div className="sp-conceptHead">
            <div className="sp-index">A</div>
            <h2>One mark, two matchday contexts</h2>
            <span>Primary study</span>
          </div>
          <div className="sp-previews">
            <div className="sp-preview">
              <div className="sp-iconStage"><PhoneIcon /></div>
              <div className="sp-label">Phone / launcher</div>
              <h3>Full shield</h3>
              <p>Classic silhouette, complete field watermark</p>
            </div>
            <div className="sp-divider" />
            <div className="sp-preview">
              <div className="sp-iconStage"><WatchIcon /></div>
              <div className="sp-label">Wear OS / launcher</div>
              <h3>Round-mask cut</h3>
              <p>Same crest, with a slim green edge instead of a dark rim</p>
            </div>
          </div>
        </section>
        <footer className="sp-bottom">
          <div className="sp-trade">
            <div className="sp-tradeMark" />
            <p><strong>Tradeoff:</strong> The traditional shield earns instant team recognition, while its layered pitch watermark asks for a little more breathing room than a bare monogram.</p>
          </div>
          <TinyReadCheck />
        </footer>
      </section>
    </main>
  );
}

export default ShieldPitch;
