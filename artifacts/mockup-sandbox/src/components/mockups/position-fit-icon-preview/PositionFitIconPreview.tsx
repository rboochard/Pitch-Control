const GLYPHS = {
  users: 61962,
  target: 61933,
  crosshair: 61779,
} as const;

type IconName = keyof typeof GLYPHS;

function Glyph({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <span className="fit-glyph" style={{ fontSize: size }} aria-hidden="true">
      {String.fromCharCode(GLYPHS[name])}
    </span>
  );
}

export function PositionFitIconPreview() {
  return (
    <main className="fit-icon-page">
      <style>{`
        @font-face {
          font-family: "Pitch Feather";
          src: url("/__mockup/fonts/Feather.ttf") format("truetype");
          font-weight: 400;
          font-style: normal;
          font-display: block;
        }
        * { box-sizing: border-box; }
        .fit-icon-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 26px;
          color: #edf3ed;
          background: #101a15;
          font-family: Inter, system-ui, sans-serif;
        }
        .fit-card {
          width: 100%;
          max-width: 590px;
          padding: 22px;
          border: 1px solid #34453a;
          border-radius: 18px;
          background: #19251d;
        }
        .fit-glyph {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: "Pitch Feather";
          font-weight: 400;
          line-height: 1;
        }
        .kicker {
          margin: 0 0 7px;
          color: #83c89e;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .14em;
          text-transform: uppercase;
        }
        h1 {
          margin: 0;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 28px;
          font-weight: 500;
          letter-spacing: -.025em;
        }
        .intro {
          margin: 8px 0 18px;
          color: #a8b6ac;
          font-size: 12px;
          line-height: 1.5;
        }
        .controls {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .control {
          min-height: 86px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 1px solid #405447;
          border-radius: 12px;
          color: #edf3ed;
          background: #202f25;
          font-size: 13px;
          font-weight: 700;
        }
        .control .fit-glyph { color: #9aada0; }
        .control.position {
          border-color: #7fc89b;
          background: #24392b;
          box-shadow: inset 0 0 0 1px #7fc89b;
        }
        .control.position .fit-glyph { color: #8bd2a5; }
        .legend {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          margin-top: 15px;
          color: #95a69a;
          font-size: 11px;
        }
        .legend .fit-glyph { color: #a8b6ac; }
        @media (max-width: 520px) {
          .fit-icon-page { padding: 14px; }
          .fit-card { padding: 18px; }
          h1 { font-size: 25px; }
        }
      `}</style>
      <section className="fit-card" aria-label="Position Fit icon comparison">
        <p className="kicker">Roster recommendations</p>
        <h1>Position Fit uses Crosshair</h1>
        <p className="intro">
          The related controls share a visual style but use distinct icons:
          Formation Fit compares team shapes; Position Fit matches players to roles.
        </p>
        <div className="controls">
          <div className="control">
            <Glyph name="target" size={23} />
            <span>Formation Fit</span>
          </div>
          <div className="control position">
            <Glyph name="crosshair" size={23} />
            <span>Position Fit</span>
          </div>
        </div>
        <div className="legend">
          <Glyph name="users" size={15} />
          <span>Users stays with the Roster and player lists.</span>
        </div>
      </section>
    </main>
  );
}
