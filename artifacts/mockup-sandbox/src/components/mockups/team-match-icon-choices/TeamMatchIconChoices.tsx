const ICONS = {
  folder: 61808,
  calendar: 61735,
  flag: 61807,
  shield: 61910,
  home: 61828,
  award: 61721,
  "play-circle": 61887,
  activity: 61696,
  clipboard: 61752,
  clock: 61753,
} as const;

type IconName = keyof typeof ICONS;

function Glyph({ name, size = 28 }: { name: IconName; size?: number }) {
  return (
    <span className="choice-glyph" style={{ fontSize: size }} aria-hidden="true">
      {String.fromCharCode(ICONS[name])}
    </span>
  );
}

const GROUPS: {
  title: string;
  current: IconName;
  currentLabel: string;
  options: { icon: IconName; name: string; meaning: string; selected?: boolean }[];
}[] = [
  {
    title: "Teams",
    current: "flag",
    currentLabel: "Selected · Flag",
    options: [
      { icon: "flag", name: "Flag", meaning: "Club or team identity", selected: true },
      { icon: "shield", name: "Shield", meaning: "Classic team crest" },
      { icon: "home", name: "Home", meaning: "Team hub" },
      { icon: "award", name: "Award", meaning: "Team achievement" },
    ],
  },
  {
    title: "Matches",
    current: "clipboard",
    currentLabel: "Selected · Clipboard",
    options: [
      { icon: "play-circle", name: "Play circle", meaning: "Match action" },
      { icon: "activity", name: "Activity", meaning: "Live play" },
      { icon: "clipboard", name: "Clipboard", meaning: "Match record", selected: true },
      { icon: "clock", name: "Clock", meaning: "Match timing" },
    ],
  },
];

export function TeamMatchIconChoices() {
  return (
    <main className="icon-choice-page">
      <style>{`
        @font-face {
          font-family: "Pitch Feather";
          src: url("/__mockup/fonts/Feather.ttf") format("truetype");
          font-weight: 400;
          font-style: normal;
          font-display: block;
        }
        * { box-sizing: border-box; }
        .icon-choice-page {
          min-height: 100vh;
          padding: 30px;
          color: #f0f4ee;
          background: #101a15;
          font-family: Inter, system-ui, sans-serif;
        }
        .choice-glyph {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: "Pitch Feather";
          font-weight: 400;
          line-height: 1;
        }
        .choice-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 18px;
          padding-bottom: 18px;
          border-bottom: 1px solid #33443a;
        }
        .eyebrow {
          margin: 0 0 8px;
          color: #82c79e;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .15em;
          text-transform: uppercase;
        }
        h1 {
          margin: 0;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 30px;
          font-weight: 500;
          letter-spacing: -.03em;
        }
        .head-note {
          max-width: 250px;
          margin: 0;
          color: #a7b5ab;
          font-size: 12px;
          line-height: 1.5;
        }
        .choice-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-top: 20px;
        }
        .choice-group {
          min-width: 0;
          padding: 16px;
          border: 1px solid #35463b;
          border-radius: 14px;
          background: #19251d;
        }
        .group-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 13px;
        }
        h2 {
          margin: 0;
          color: #f0f4ee;
          font-size: 17px;
          font-weight: 750;
        }
        .current-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 9px;
          border: 1px solid #405447;
          border-radius: 999px;
          color: #b4c1b7;
          background: #121b16;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        .current-chip .choice-glyph { color: #a8b5aa; }
        .options {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .option {
          min-height: 126px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 12px 8px;
          border: 1px solid #415346;
          border-radius: 11px;
          background: #213027;
          text-align: center;
        }
        .option-selected {
          border-color: #80c99d;
          background: #25382b;
          box-shadow: inset 0 0 0 1px #80c99d;
        }
        .option .choice-glyph { color: #8bd1a4; }
        .option strong { color: #f0f4ee; font-size: 13px; }
        .option > span:not(.selected-tag) { color: #a6b6aa; font-size: 10px; line-height: 1.3; }
        .selected-tag {
          padding: 3px 7px;
          border-radius: 999px;
          color: #102018;
          background: #80c99d;
          font-size: 8px;
          font-weight: 800;
          letter-spacing: .06em;
          text-transform: uppercase;
        }
        .bottom-note {
          margin: 16px 2px 0;
          color: #829188;
          font-size: 10px;
          line-height: 1.45;
        }
        @media (max-width: 760px) {
          .icon-choice-page { padding: 20px 14px; }
          .choice-head { align-items: flex-start; flex-direction: column; gap: 9px; }
          .head-note { max-width: none; }
          .choice-grid { grid-template-columns: 1fr; }
        }
      `}</style>
      <header className="choice-head">
        <div>
          <p className="eyebrow">Pitch Control · Navigation icons</p>
          <h1>Choose clearer Team and Match icons</h1>
        </div>
        <p className="head-note">
          The selected choices are highlighted. The other icons remain visible for reference.
        </p>
      </header>
      <div className="choice-grid">
        {GROUPS.map((group) => (
          <section className="choice-group" key={group.title} aria-label={`${group.title} icon options`}>
            <div className="group-head">
              <h2>{group.title}</h2>
              <span className="current-chip">
                <Glyph name={group.current} size={16} />
                {group.currentLabel}
              </span>
            </div>
            <div className="options">
              {group.options.map((option) => (
                <div className={`option${option.selected ? " option-selected" : ""}`} key={option.icon}>
                  <Glyph name={option.icon} />
                  <strong>{option.name}</strong>
                  <span>{option.meaning}</span>
                  {option.selected ? <span className="selected-tag">Selected</span> : null}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="bottom-note">These assignments are now shared through the app’s icon registry.</p>
    </main>
  );
}
