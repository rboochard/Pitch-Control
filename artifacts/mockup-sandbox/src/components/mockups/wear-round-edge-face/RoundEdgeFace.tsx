import { useState } from "react";

type EventKind = "Goal" | "Shot" | "Save" | "Tackle" | "Key Pass" | "Foul" | "Interception" | "Substitution";
type EventSide = "Us" | "Them" | "Match";

const events: EventKind[] = ["Goal", "Shot", "Save", "Tackle"];
const quickEvents: EventKind[] = ["Key Pass", "Foul", "Interception"];

export function RoundEdgeFace() {
  const [recorded, setRecorded] = useState<{ side: EventSide; kind: EventKind } | null>(null);
  const [clockRunning, setClockRunning] = useState(true);

  const record = (side: EventSide, kind: EventKind) => {
    setRecorded({ side, kind });
    window.setTimeout(() => setRecorded(null), 1500);
  };

  return (
    <div className="ref-stage">
      <style>{`
        .ref-stage {
          --field: #14241b;
          --surface: #1d3025;
          --surface-hi: #294333;
          --mint: #9bd6a9;
          --ink: #f2f5ed;
          --quiet: #91a394;
          min-height: 100dvh;
          display: grid;
          place-items: center;
          overflow: hidden;
          background:
            radial-gradient(ellipse at 50% 44%, rgba(96,137,101,.18), transparent 47%),
            #101a14;
          color: var(--ink);
          font-family: 'Manrope', 'DM Sans', sans-serif;
          padding: 28px;
        }
        .ref-stage * { box-sizing: border-box; }
        .ref-watch {
          position: relative;
          width: min(390px, 88vw);
          aspect-ratio: 1;
          border-radius: 50%;
          padding: 12px;
          background: linear-gradient(145deg, #536057 0%, #202923 22%, #374239 57%, #151c17 100%);
          box-shadow: 0 28px 80px rgba(0,0,0,.55), inset 0 1px 1px rgba(255,255,255,.44), inset 0 -2px 4px rgba(0,0,0,.7);
        }
        .ref-watch:before, .ref-watch:after {
          content: "";
          position: absolute;
          z-index: 0;
          left: 50%;
          width: 116px;
          height: 90px;
          transform: translateX(-50%);
          background: repeating-linear-gradient(90deg, #202a23 0 7px, #2e3a31 8px 10px, #1b241e 11px 17px);
          border: 1px solid #566158;
        }
        .ref-watch:before { bottom: calc(100% - 19px); border-radius: 24px 24px 8px 8px; }
        .ref-watch:after { top: calc(100% - 19px); border-radius: 8px 8px 24px 24px; }
        .ref-crown {
          position: absolute;
          z-index: 1;
          right: -7px;
          top: 29%;
          width: 12px;
          height: 48px;
          border-radius: 0 7px 7px 0;
          background: linear-gradient(90deg,#5c695f,#b0b9ae 48%,#3a453d);
          border: 1px solid #7b887d;
        }
        .ref-bezel {
          position: relative;
          z-index: 2;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          padding: 5px;
          background: #080d09;
          box-shadow: inset 0 0 0 1px #59645a;
        }
        .ref-face {
          position: relative;
          width: 100%;
          height: 100%;
          overflow: hidden;
          border-radius: 50%;
          background:
            radial-gradient(ellipse at 50% 46%, rgba(45,75,54,.35), transparent 54%),
            var(--field);
          box-shadow: inset 0 0 22px rgba(0,0,0,.47);
        }
        .ref-face:before {
          content: "";
          position: absolute;
          inset: 9%;
          border: 1px solid rgba(153,201,158,.08);
          border-radius: 50%;
          pointer-events: none;
        }
        .ref-opponent-arc {
          position: absolute;
          z-index: 2;
          top: 2%;
          left: 5%;
          width: 90%;
          height: 13%;
          overflow: visible;
          pointer-events: none;
        }
        .ref-opponent-arc svg { width: 100%; height: 100%; overflow: visible; }
        .ref-opponent-arc text {
          fill: #c5d4c4;
          font: 600 19px 'DM Mono', monospace;
          letter-spacing: 2px;
          text-transform: uppercase;
        }
        .ref-live-status {
          position: absolute;
          z-index: 2;
          top: 17%;
          left: 50%;
          transform: translateX(-50%);
          width: 52%;
          text-align: center;
          color: var(--mint);
          font: 700 clamp(7px, 2vw, 8px)/1.2 'DM Mono', monospace;
          letter-spacing: .14em;
          white-space: nowrap;
          text-transform: uppercase;
        }
        .ref-live-status:before {
          content: "";
          display: inline-block;
          width: 5px;
          height: 5px;
          margin: 0 5px 1px 0;
          border-radius: 50%;
          background: var(--mint);
          box-shadow: 0 0 6px rgba(155,214,169,.75);
        }
        .ref-live-status[data-running="false"]:before {
          background: #c9a96e;
          box-shadow: none;
        }
        .ref-center {
          position: absolute;
          z-index: 3;
          top: 35%;
          left: 50%;
          transform: translateX(-50%);
          width: 38%;
          text-align: center;
          pointer-events: none;
        }
        .ref-clock {
          color: var(--mint);
          font: 500 clamp(25px, 8vw, 36px)/1 'DM Mono', monospace;
          letter-spacing: -.065em;
          font-variant-numeric: tabular-nums;
          text-shadow: 0 0 20px rgba(155,214,169,.1);
        }
        .ref-period {
          margin-top: 5px;
          color: #9cae9f;
          font: 500 clamp(6px, 1.8vw, 8px)/1 'DM Mono', monospace;
          letter-spacing: .05em;
          white-space: nowrap;
        }
        .ref-score {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-top: 8px;
          color: var(--ink);
          font: 700 clamp(20px, 6vw, 26px)/1 'Manrope', sans-serif;
          font-variant-numeric: tabular-nums;
        }
        .ref-score em {
          color: #718374;
          font: 400 13px/1 'DM Mono', monospace;
          font-style: normal;
        }
        .ref-side {
          position: absolute;
          z-index: 4;
          top: 25%;
          width: 37%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
        }
        .ref-side.them { left: 0; align-items: flex-start; }
        .ref-side.us { right: 0; align-items: flex-end; }
        .ref-side-label {
          width: 100%;
          color: var(--mint);
          font: 700 8px/1 'DM Mono', monospace;
          letter-spacing: .15em;
          margin-bottom: 0;
          text-align: center;
        }
        .ref-event {
          display: flex;
          align-items: center;
          height: 34px;
          border: 1px solid rgba(210,232,211,.09);
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 700 12px/1 'Manrope', sans-serif;
          letter-spacing: -.015em;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
          transition: transform .14s ease, background .14s ease, border-color .14s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .ref-event:active { transform: scale(.94); background: #3a5941; border-color: rgba(155,214,169,.45); }
        .ref-side.us .ref-event { border-radius: 10px 16px 16px 10px; }
        .ref-side.them .ref-event { border-radius: 16px 10px 10px 16px; }
        .ref-side.them .ref-event { justify-content: flex-end; padding-right: 10px; text-align: right; }
        .ref-side.us .ref-event { justify-content: flex-start; padding-left: 10px; text-align: left; }
        .ref-event.ref-goal { width: 86%; }
        .ref-event.ref-shot { width: 92%; }
        .ref-event.ref-save { width: 96%; }
        .ref-event.ref-tackle { width: 100%; }
        .ref-corner-control {
          position: absolute;
          z-index: 5;
          top: 7%;
          width: 24%;
          height: 12%;
          border: 1px solid rgba(210,232,211,.09);
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 900 10px/1 'DM Mono', monospace;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
          transition: transform .14s ease, background .14s ease, border-color .14s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .ref-corner-control:active {
          transform: scale(.94);
          background: #3a5941;
          border-color: rgba(155,214,169,.45);
        }
        .ref-corner-control.sub {
          left: 4%;
          justify-content: flex-end;
          text-align: right;
          padding-right: 10px;
          border-radius: 3px 13px 13px 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.06), inset -2px 0 rgba(155,214,169,.12);
        }
        .ref-corner-control.clock {
          right: 4%;
          justify-content: flex-start;
          text-align: left;
          padding-left: 10px;
          font-size: 17px;
          border-radius: 13px 3px 8px 13px;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.06), inset 2px 0 rgba(155,214,169,.12);
        }
        .play-glyph {
          width: 0;
          height: 0;
          border-top: 6px solid transparent;
          border-bottom: 6px solid transparent;
          border-left: 9px solid #e9f1e7;
          margin-left: 3px;
        }
        .stop-glyph {
          width: 9px;
          height: 9px;
          border-radius: 1px;
          background: #e9f1e7;
        }
        .ref-quick:active,
        .ref-quick.middle:active {
          background: #3a5941;
          border-color: rgba(155,214,169,.6);
        }
        .ref-quick:not(.middle):active { transform: scale(.94); }
        .ref-quick-row {
          position: absolute;
          z-index: 5;
          inset: 0;
          pointer-events: none;
        }
        .ref-quick {
          position: absolute;
          width: 36%;
          height: 43px;
          padding: 0 13px;
          border: 1px solid rgba(210,232,211,.09);
          border-radius: 24px 10px 4px 19px;
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 800 9px/1 'Manrope', sans-serif;
          cursor: pointer;
          white-space: nowrap;
          pointer-events: auto;
          -webkit-tap-highlight-color: transparent;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04), inset -2px 0 rgba(155,214,169,.1);
          transition: transform .14s ease, background .14s ease, border-color .14s ease;
        }
        .ref-quick.left {
          left: 2%;
          bottom: 2%;
          transform: none;
          text-align: right;
          justify-content: flex-end;
          border-radius: 27px 10px 5px 22px;
          clip-path: polygon(0 0, 100% 0, 100% 100%, 14% 100%, 7% 92%, 3% 79%, 0 61%);
          box-shadow: 0 3px 6px rgba(0,0,0,.24), inset 0 1px rgba(255,255,255,.06), inset -2px 0 rgba(155,214,169,.12);
        }
        .ref-quick.middle {
          left: 38%;
          bottom: 6%;
          width: 24%;
          border-radius: 999px;
          background: linear-gradient(180deg, #2a4031, #203428);
          border: 1px solid rgba(210,232,211,.14);
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
        }
        .ref-quick.middle:before {
          display: none;
        }
        .ref-quick.right {
          right: 2%;
          bottom: 2%;
          transform: none;
          text-align: left;
          justify-content: flex-start;
          border-radius: 10px 27px 22px 5px;
          clip-path: polygon(0 0, 100% 0, 100% 61%, 97% 79%, 93% 92%, 86% 100%, 0 100%);
          box-shadow: 0 3px 6px rgba(0,0,0,.24), inset 0 1px rgba(255,255,255,.06), inset 2px 0 rgba(155,214,169,.12);
        }
        .ref-toast {
          position: absolute;
          z-index: 6;
          left: 50%;
          bottom: 3%;
          transform: translateX(-50%);
          padding: 6px 10px;
          border: 1px solid rgba(155,214,169,.22);
          border-radius: 999px;
          background: rgba(19,35,24,.95);
          color: #c6e7cb;
          font: 500 8px/1 'DM Mono', monospace;
          white-space: nowrap;
          animation: ref-in .16s ease-out;
        }
        @keyframes ref-in { from { opacity: 0; transform: translate(-50%, 4px); } to { opacity: 1; transform: translate(-50%, 0); } }
        @media (max-width: 440px) {
          .ref-stage { padding: 25px; }
          .ref-watch { width: min(360px, 86vw); padding: 10px; }
          .ref-side { gap: 3px; top: 25%; width: 37%; }
          .ref-event { height: 33px; font-size: 11px; }
          .ref-clock { font-size: clamp(24px, 8vw, 34px); }
          .ref-quick { height: 40px; font-size: 9px; padding: 0 10px; }
          .ref-quick.left { left: 2%; bottom: 2%; }
          .ref-quick.right { right: 2%; bottom: 2%; }
          .ref-quick.middle { left: 38%; width: 24%; bottom: 6%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ref-event, .ref-corner-control, .ref-quick { transition: none; }
          .ref-toast { animation: none; }
        }
      `}</style>
      <div className="ref-watch" aria-label="Pitch Control round watch face">
        <span className="ref-crown" />
        <div className="ref-bezel">
          <div className="ref-face">
            <div className="ref-opponent-arc" aria-label="Opponent Northside FC">
              <svg viewBox="0 0 300 60" aria-hidden="true">
                <defs><path id="opponent-name-arc" d="M 34 52 Q 150 -5 266 52" /></defs>
                <text><textPath href="#opponent-name-arc" startOffset="50%" textAnchor="middle">NORTHSIDE FC</textPath></text>
              </svg>
            </div>
            <div className="ref-live-status" data-running={clockRunning}>LIVE MATCH</div>
            <button
              className="ref-corner-control sub"
              type="button"
              aria-label="Substitute players"
              onClick={() => record("Match", "Substitution")}
            >
              <span>SUB</span>
            </button>
            <button
              className="ref-corner-control clock"
              type="button"
              aria-label={clockRunning ? "Stop clock" : "Start clock"}
              onClick={() => setClockRunning((running) => !running)}
            >
              <span className={clockRunning ? "stop-glyph" : "play-glyph"} aria-hidden="true" />
            </button>
            <div className="ref-side them" aria-label="Opponent event buttons">
              <span className="ref-side-label">NSFC</span>
              {events.map((kind) => (
                <button key={`them-${kind}`} className={`ref-event ref-${kind.toLowerCase()}`} type="button" onClick={() => record("Them", kind)}>
                  {kind}
                </button>
              ))}
            </div>
            <div className="ref-side us" aria-label="Our team event buttons">
              <span className="ref-side-label">NUSC</span>
              {events.map((kind) => (
                <button key={`us-${kind}`} className={`ref-event ref-${kind.toLowerCase()}`} type="button" onClick={() => record("Us", kind)}>
                  {kind}
                </button>
              ))}
            </div>
            <div className="ref-center" aria-label="Match clock and score">
              <div className="ref-clock">12:48</div>
              <div className="ref-period">{clockRunning ? "1ST HALF · RUNNING" : "1ST HALF · STOPPED"}</div>
              <div className="ref-score"><span>2</span><em>:</em><span>1</span></div>
            </div>
            <div className="ref-quick-row" aria-label="Additional match events">
              {quickEvents.map((kind) => (
                <button
                  key={kind}
                  className={`ref-quick ${kind === "Key Pass" ? "left" : kind === "Foul" ? "middle" : "right"}`}
                  type="button"
                  aria-label={kind}
                  onClick={() => record("Match", kind)}
                >
                  {kind === "Interception" ? "INT." : kind.toUpperCase()}
                </button>
              ))}
            </div>
            {recorded && <div className="ref-toast" role="status">{recorded.side} · {recorded.kind} recorded</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
