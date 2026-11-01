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
          top: 15%;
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
          top: 33%;
          left: 50%;
          transform: translateX(-50%);
          width: 28%;
          text-align: center;
          pointer-events: none;
        }
        .ref-clock {
          color: var(--mint);
          font: 500 clamp(19px, 6.3vw, 28px)/1 'DM Mono', monospace;
          letter-spacing: -.065em;
          font-variant-numeric: tabular-nums;
          text-shadow: 0 0 20px rgba(155,214,169,.1);
        }
        .ref-period {
          margin-top: 4px;
          color: #9cae9f;
          font: 500 clamp(6px, 1.8vw, 8px)/1 'DM Mono', monospace;
          letter-spacing: .05em;
          white-space: nowrap;
        }
        .ref-score {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 7px;
          color: var(--ink);
          font: 700 clamp(17px, 5vw, 22px)/1 'Manrope', sans-serif;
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
          top: 22%;
          width: 36%;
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
          height: 30px;
          border: 1px solid rgba(210,232,211,.09);
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 650 11px/1 'Manrope', sans-serif;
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
        .ref-controls {
          position: absolute;
          z-index: 5;
          top: 66%;
          left: 14%;
          width: 72%;
          display: flex;
          gap: 4px;
        }
        .ref-control {
          flex: 1;
          height: 25px;
          border: 1px solid rgba(210,232,211,.14);
          border-radius: 999px;
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #d9e4d8;
          font: 700 9px/1 'DM Mono', monospace;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .ref-control:active, .ref-quick:active { background: #3a5941; border-color: rgba(155,214,169,.6); }
        .ref-quick-row {
          position: absolute;
          z-index: 5;
          left: 15%;
          bottom: 15%;
          width: 70%;
          display: flex;
          gap: 3px;
        }
        .ref-quick {
          flex: 1;
          min-width: 0;
          height: 27px;
          padding: 0 2px;
          border: 1px solid rgba(210,232,211,.14);
          border-radius: 999px;
          background: linear-gradient(180deg, #2a4031, #203428);
          color: #e5ede3;
          font: 700 7.5px/1 'Manrope', sans-serif;
          cursor: pointer;
          white-space: nowrap;
          -webkit-tap-highlight-color: transparent;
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
          .ref-side { gap: 3px; top: 22%; width: 36%; }
          .ref-event { height: 29px; font-size: 10px; }
          .ref-controls { top: 66%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ref-event { transition: none; }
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
            <div className="ref-controls" aria-label="Match controls">
              <button className="ref-control" type="button" onClick={() => record("Match", "Substitution")}>↔ SUB</button>
              <button className="ref-control" type="button" onClick={() => setClockRunning((running) => !running)}>
                {clockRunning ? "■ STOP" : "▶ START"}
              </button>
            </div>
            <div className="ref-quick-row" aria-label="Additional match events">
              {quickEvents.map((kind) => (
                <button
                  key={kind}
                  className="ref-quick"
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
