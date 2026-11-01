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
           top: 1%;
           left: 6%;
           width: 88%;
           height: 14%;
          overflow: visible;
          pointer-events: none;
        }
        .ref-opponent-arc svg { width: 100%; height: 100%; overflow: visible; }
        .ref-opponent-arc text {
          fill: #c5d4c4;
          font: 700 24px 'DM Mono', monospace;
          letter-spacing: 2px;
          text-transform: uppercase;
        }
        .ref-center {
          position: absolute;
           z-index: 6;
           top: 26%;
            left: 26%;
            width: 48%;
          aspect-ratio: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
           padding: 2px;
          border: 1px solid rgba(155,214,169,.18);
          border-radius: 50%;
          background: linear-gradient(180deg, rgba(29,48,37,.96), rgba(20,36,27,.96));
          box-shadow: 0 5px 12px rgba(0,0,0,.3), inset 0 1px rgba(255,255,255,.06);
          text-align: center;
        }
        .ref-clock-control {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 0;
          border: 0;
          margin: 0;
          background: transparent;
          color: inherit;
          font: inherit;
          cursor: pointer;
          transition: transform .14s ease, opacity .14s ease;
        }
        .ref-clock-control:active { transform: scale(.98); }
        .ref-clock-control:focus-visible { outline: 2px solid var(--mint); outline-offset: 2px; border-radius: 8px; }
        .ref-clock-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 10px;
          height: 10px;
          margin-bottom: 3px;
          opacity: .2;
          pointer-events: none;
        }
        .ref-clock-icon.play {
          width: 0;
          height: 0;
          margin-bottom: 3px;
          border-top: 5px solid transparent;
          border-bottom: 5px solid transparent;
          border-left: 8px solid var(--ink);
          transform: translateX(1px);
        }
        .ref-clock-icon.stop {
          width: 8px;
          height: 8px;
          border-radius: 1px;
          background: var(--ink);
        }
        .ref-clock {
          color: var(--mint);
           font: 700 clamp(42px, 12vw, 52px)/1 'DM Mono', monospace;
           letter-spacing: -.075em;
          font-variant-numeric: tabular-nums;
          text-shadow: 0 0 20px rgba(155,214,169,.1);
        }
        .ref-period {
           margin-top: 3px;
          color: #9cae9f;
          font: 500 clamp(8px, 2vw, 9px)/1 'DM Mono', monospace;
          letter-spacing: .035em;
          white-space: nowrap;
        }
        .ref-score {
          display: flex;
          align-items: center;
          justify-content: center;
           gap: 5px;
           margin-top: 4px;
          color: var(--ink);
           font: 700 clamp(36px, 10vw, 44px)/1 'Manrope', sans-serif;
          font-variant-numeric: tabular-nums;
        }
        .ref-score em {
          color: #718374;
           font: 400 18px/1 'DM Mono', monospace;
          font-style: normal;
        }
        .ref-side {
          position: absolute;
          z-index: 4;
           inset: 0;
           width: 100%;
          pointer-events: none;
        }
        .ref-side.them { left: 0; }
        .ref-side.us { right: 0; }
        .ref-side-label {
          position: absolute;
          top: 17%;
          width: 31%;
          color: #c5d4c4;
          font: 700 15px/1 'DM Mono', monospace;
          letter-spacing: .07em;
          text-align: center;
          pointer-events: none;
        }
        .ref-event {
           position: absolute;
          display: flex;
          align-items: center;
          justify-content: center;
           height: 12%;
           border-radius: 15px;
          border: 1px solid rgba(210,232,211,.09);
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 700 15px/1 'Manrope', sans-serif;
          letter-spacing: -.015em;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
           transition: transform .14s ease, background .14s ease, border-color .14s ease;
          -webkit-tap-highlight-color: transparent;
          pointer-events: auto;
        }
        .ref-event:active { transform: scale(.94); background: #3a5941; border-color: rgba(155,214,169,.45); }
        .ref-event span {
          position: absolute;
          left: var(--label-x, 50%);
          transform: translateX(-50%);
          white-space: nowrap;
          pointer-events: none;
        }
        .ref-side.them .ref-side-label { left: 8%; }
        .ref-side.us .ref-side-label { right: 8%; }
         .ref-side.them .ref-event:nth-of-type(1) { top: 23%; left: -3%; width: 49%; --label-x: 60%; }
         .ref-side.them .ref-event:nth-of-type(2) { top: 37%; left: -3%; width: 49%; --label-x: 36%; }
         .ref-side.them .ref-event:nth-of-type(3) { top: 51%; left: -3%; width: 49%; --label-x: 36%; }
         .ref-side.them .ref-event:nth-of-type(4) { top: 65%; left: -3%; width: 49%; --label-x: 40%; }
         .ref-side.us .ref-event:nth-of-type(1) { top: 23%; right: -3%; width: 49%; --label-x: 40%; }
         .ref-side.us .ref-event:nth-of-type(2) { top: 37%; right: -3%; width: 49%; --label-x: 64%; }
         .ref-side.us .ref-event:nth-of-type(3) { top: 51%; right: -3%; width: 49%; --label-x: 64%; }
         .ref-side.us .ref-event:nth-of-type(4) { top: 65%; right: -3%; width: 49%; --label-x: 60%; }
        .ref-corner-control {
          position: absolute;
          z-index: 5;
          top: 13%;
          width: 14%;
          height: 8%;
          border: 1px solid rgba(210,232,211,.09);
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 800 15px/1 'DM Mono', monospace;
          border-radius: 15px;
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
           top: 15%;
           left: 39%;
           width: 22%;
           height: 10%;
           justify-content: center;
           text-align: center;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.06), inset -2px 0 rgba(155,214,169,.12);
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
          height: 44px;
          padding: 0 4px;
          border: 1px solid rgba(210,232,211,.09);
           border-radius: 15px;
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
           font: 700 15px/1 'Manrope', sans-serif;
          cursor: pointer;
          white-space: nowrap;
          pointer-events: auto;
          -webkit-tap-highlight-color: transparent;
          box-shadow: 0 2px 4px rgba(0,0,0,.19), inset 0 1px rgba(255,255,255,.04);
          transition: transform .14s ease, background .14s ease, border-color .14s ease;
        }
        .ref-quick span {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          white-space: nowrap;
          pointer-events: none;
        }
        .ref-quick.left {
          left: -9%;
          bottom: -17%;
          width: 44%;
          height: 36%;
          transform: none;
        }
        .ref-quick.left span {
          left: 80%;
          top: 7%;
          transform: translate(-50%, 0);
        }
        .ref-quick.middle {
          left: 39%;
          bottom: 7%;
          width: 22%;
          height: 16%;
          background: linear-gradient(180deg, #2a4031, #203428);
        }
        .ref-quick.middle span {
          top: 10%;
          transform: translate(-50%, 0);
        }
        .ref-quick.right {
          right: -9%;
          bottom: -17%;
          width: 44%;
          height: 36%;
          transform: none;
        }
        .ref-quick.right span {
          left: 20%;
          top: 7%;
          transform: translate(-50%, 0);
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
           .ref-center { padding: 1.5px; }
           .ref-clock { font-size: clamp(40px, 12vw, 48px); }
           .ref-score { font-size: clamp(34px, 10vw, 42px); }
           .ref-quick { height: 12%; padding: 0 3px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ref-event, .ref-corner-control, .ref-quick, .ref-clock-control { transition: none; }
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
              <span>Sub</span>
            </button>
            <div className="ref-side them" aria-label="Opponent event buttons">
              <span className="ref-side-label">NSFC</span>
              {events.map((kind) => (
                <button key={`them-${kind}`} className={`ref-event ref-${kind.toLowerCase()}`} type="button" onClick={() => record("Them", kind)}>
                    <span>{kind}</span>
                </button>
              ))}
            </div>
            <div className="ref-side us" aria-label="Our team event buttons">
              <span className="ref-side-label">NUSC</span>
              {events.map((kind) => (
                <button key={`us-${kind}`} className={`ref-event ref-${kind.toLowerCase()}`} type="button" onClick={() => record("Us", kind)}>
                    <span>{kind}</span>
                </button>
              ))}
            </div>
            <div className="ref-center" aria-label="Match clock and score">
              <button
                className="ref-clock-control"
                type="button"
                aria-label={clockRunning ? "Stop match clock" : "Start match clock"}
                onClick={() => setClockRunning((running) => !running)}
              >
                <span
                  className={`ref-clock-icon ${clockRunning ? "stop" : "play"}`}
                  aria-hidden="true"
                />
                <span className="ref-clock">12:48</span>
              </button>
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
                  <span>{kind === "Interception" ? "Int." : kind}</span>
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
