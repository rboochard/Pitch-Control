import { useState } from "react";

type EventKind = "Goal" | "Shot" | "Save" | "Tackle" | "Pass" | "Foul" | "Interception" | "Substitution";
type EventSide = "Us" | "Them" | "Match";

const events: EventKind[] = ["Goal", "Shot", "Save", "Tackle"];
const quickEvents: EventKind[] = ["Pass", "Foul", "Interception"];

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
          overflow: visible;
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
          height: 15%;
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
        .ref-center {
          position: absolute;
          z-index: 3;
          top: 20%;
          left: 26%;
          width: 48%;
          aspect-ratio: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 10px;
          border: 1px solid rgba(155,214,169,.18);
          border-radius: 50%;
          background: linear-gradient(180deg, rgba(29,48,37,.96), rgba(20,36,27,.96));
          box-shadow: 0 5px 12px rgba(0,0,0,.3), inset 0 1px rgba(255,255,255,.06);
          text-align: center;
          pointer-events: none;
        }
        .ref-clock {
          color: var(--mint);
          font: 600 clamp(32px, 9vw, 40px)/1 'DM Mono', monospace;
          letter-spacing: -.065em;
          font-variant-numeric: tabular-nums;
          text-shadow: 0 0 20px rgba(155,214,169,.1);
        }
        .ref-period {
          margin-top: 5px;
          color: #9cae9f;
          font: 500 clamp(8px, 2vw, 9px)/1 'DM Mono', monospace;
          letter-spacing: .035em;
          white-space: nowrap;
        }
        .ref-score {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 8px;
          color: var(--ink);
          font: 700 clamp(28px, 7.5vw, 32px)/1 'Manrope', sans-serif;
          font-variant-numeric: tabular-nums;
        }
        .ref-score em {
          color: #718374;
          font: 400 16px/1 'DM Mono', monospace;
          font-style: normal;
        }
        .ref-side {
          position: absolute;
          z-index: 4;
          top: 20%;
          width: 27%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
        }
        .ref-side.them { left: 0; align-items: flex-start; }
        .ref-side.us { right: 0; align-items: flex-end; }
        .ref-side-label {
          width: 100%;
          color: #c5d4c4;
          font: 700 9px/1 'DM Mono', monospace;
          letter-spacing: .09em;
          margin-bottom: 1px;
          text-align: center;
        }
        .ref-event {
          display: flex;
          align-items: center;
          height: 35px;
          width: 100%;
          border-radius: 13px;
          border: 1px solid rgba(210,232,211,.09);
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 700 12px/1 'Manrope', sans-serif;
          letter-spacing: -.015em;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
          --arc-shift: 0;
          transform: translateX(var(--arc-shift));
          transition: transform .14s ease, background .14s ease, border-color .14s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .ref-event:active { transform: translateX(var(--arc-shift)) scale(.94); background: #3a5941; border-color: rgba(155,214,169,.45); }
        .ref-side.them .ref-event { justify-content: flex-end; padding-right: 10px; text-align: right; }
        .ref-side.us .ref-event { justify-content: flex-start; padding-left: 10px; text-align: left; }
        .ref-side.them .ref-event:nth-of-type(1),
        .ref-side.them .ref-event:nth-of-type(4) { --arc-shift: 10%; }
        .ref-side.us .ref-event:nth-of-type(1),
        .ref-side.us .ref-event:nth-of-type(4) { --arc-shift: -10%; }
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
          border-radius: 13px;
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
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.06), inset -2px 0 rgba(155,214,169,.12);
        }
        .ref-corner-control.clock {
          right: 4%;
          justify-content: flex-start;
          text-align: left;
          padding-left: 10px;
          font-size: 17px;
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
          display: flex;
          align-items: center;
          justify-content: center;
          width: 19%;
          height: 38px;
          padding: 0 10px;
          border: 1px solid rgba(210,232,211,.09);
          border-radius: 13px;
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 700 12px/1 'Manrope', sans-serif;
          cursor: pointer;
          white-space: nowrap;
          pointer-events: auto;
          -webkit-tap-highlight-color: transparent;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
          transition: transform .14s ease, background .14s ease, border-color .14s ease;
        }
        .ref-quick.left {
          left: 18%;
          bottom: 12%;
          transform: none;
        }
        .ref-quick.middle {
          left: 38%;
          bottom: 12%;
          width: 24%;
          background: linear-gradient(180deg, #2a4031, #203428);
        }
        .ref-quick.right {
          right: 18%;
          bottom: 12%;
          transform: none;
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
          .ref-side { gap: 3px; top: 20%; width: 27%; }
          .ref-event, .ref-quick { font-size: 12px; }
          .ref-event { height: 33px; }
          .ref-center { padding: 8px; }
          .ref-clock { font-size: clamp(32px, 9vw, 40px); }
          .ref-score { font-size: clamp(28px, 7.5vw, 32px); }
          .ref-quick { height: 36px; padding: 0 5px; }
          .ref-quick.left { left: 18%; bottom: 12%; width: 19%; }
          .ref-quick.middle { left: 38%; width: 24%; bottom: 12%; }
          .ref-quick.right { right: 18%; bottom: 12%; width: 19%; }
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
                  className={`ref-quick ${kind === "Pass" ? "left" : kind === "Foul" ? "middle" : "right"}`}
                  type="button"
                  aria-label={kind}
                  onClick={() => record("Match", kind)}
                >
                  {kind === "Interception" ? "Int." : kind}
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
