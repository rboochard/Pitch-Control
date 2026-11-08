import React from "react";
import { ChevronDown, ChevronUp, CircleHelp, Trash2, Check } from "lucide-react";
import "../player-details-dropdowns/_group.css";

type Tone = {
  fill: string;
  border: string;
  foreground: string;
  muted: string;
  icon: string;
};

const palette = {
  canvas: "#111b15",
  foreground: "#f0f4ed",
  muted: "#a2b1a5",
  outer: "#1b2a20",
  outerBorder: "#394b3d",
  outerInk: "#f0f4ed",
  outerMuted: "#a2b1a5",
  sectionButton: "#223328",
  well: "#151f18",
  wellBorder: "#394b3d",
  row: "#1b2a20",
  rowBorder: "#394b3d",
  accent: "#81c997",
  button: "#81c997",
  buttonInk: "#102117",
};

const outerTone: Tone = {
  fill: palette.sectionButton,
  border: palette.outerBorder,
  foreground: palette.outerInk,
  muted: palette.outerMuted,
  icon: palette.accent,
};

const groupTone: Tone = {
  fill: "#26372b",
  border: "#435747",
  foreground: palette.foreground,
  muted: palette.muted,
  icon: palette.accent,
};

function Disclosure({
  title,
  summary,
  expanded = false,
  onToggle,
  tone,
  compact = false,
  help = false,
}: {
  title: string;
  summary?: string;
  expanded?: boolean;
  onToggle?: () => void;
  tone: Tone;
  compact?: boolean;
  help?: boolean;
}) {
  const Icon = expanded ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      style={{
        display: "flex",
        alignItems: "center",
        gap: compact ? 10 : 8,
        width: "100%",
        minHeight: compact ? 44 : 56,
        padding: compact ? "7px 12px" : "8px 12px",
        color: tone.foreground,
        background: tone.fill,
        border: `1px solid ${tone.border}`,
        borderRadius: 10,
        boxSizing: "border-box",
        textAlign: "left",
        font: "inherit",
        cursor: onToggle ? "pointer" : "default",
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <strong style={{ fontSize: compact ? 17 : 18, lineHeight: "22px", letterSpacing: "-0.3px" }}>
            {title}
          </strong>
          {help ? <CircleHelp size={16} color={tone.icon} /> : null}
        </span>
        {summary ? (
          <span
            style={{
              display: "block",
              color: tone.muted,
              fontSize: 12,
              lineHeight: "17px",
              marginTop: 1,
              overflowWrap: "anywhere",
            }}
          >
            {summary}
          </span>
        ) : null}
      </span>
      <Icon size={19} color={tone.icon} />
    </button>
  );
}

function RatingBadge({ value }: { value: number }) {
  const color = value >= 55 ? "#a37d2c" : "#a75f3a";
  return (
    <span
      style={{
        minWidth: 47,
        padding: "6px 8px",
        textAlign: "center",
        borderRadius: 10,
        background: color,
        color: "#fbf7ed",
        fontSize: 15,
        fontWeight: 800,
      }}
    >
      {value}
    </span>
  );
}

export function PlayerDetailsPreview() {
  const [openSections, setOpenSections] = React.useState<string[]>(["Player Ratings"]);
  const [openGroups, setOpenGroups] = React.useState<string[]>(["Physical"]);
  const [saved, setSaved] = React.useState(false);
  const sectionOpen = (name: string) => openSections.includes(name);
  const groupOpen = (name: string) => openGroups.includes(name);
  const toggle = (name: string, values: string[], setValues: (next: string[]) => void) => {
    setValues(values.includes(name) ? values.filter((value) => value !== name) : [...values, name]);
  };
  const setAll = (open: boolean) => {
    setOpenSections(open ? ["Basic Info", "Position Fit", "Player Ratings"] : []);
    setOpenGroups(open ? ["Physical", "Offense", "Defense", "Technical", "Mental", "Goalkeeper"] : []);
  };

  const cardStyle: React.CSSProperties = {
    padding: 11,
    background: "#1b2a20",
    border: `1px solid ${palette.outerBorder}`,
    borderRadius: 16,
  };
  const insetStyle: React.CSSProperties = {
    marginTop: 8,
    padding: 8,
    border: `1px solid ${palette.wellBorder}`,
    background: palette.well,
    borderRadius: 12,
    display: "grid",
    gap: 5,
  };
  const ratingNames = [
    ["Physical", 54],
    ["Offense", 40],
    ["Defense", 38],
    ["Technical", 41],
    ["Mental", 33],
    ["Goalkeeper", 54],
  ] as const;

  return (
    <main
      style={{
      minHeight: "100dvh",
        boxSizing: "border-box",
        padding: "22px 16px 26px",
        background: palette.canvas,
        color: palette.foreground,
        fontFamily: "var(--pc-font)",
      }}
    >
      <header style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1 }}>
          <div style={{ color: palette.muted, fontSize: 10, fontWeight: 800, letterSpacing: 1.5 }}>
            PLAYER PROFILE
          </div>
          <div style={{ fontSize: 19, fontWeight: 800, marginTop: 2 }}>Gus</div>
        </div>
        <button
          type="button"
          aria-label="Remove player"
          style={{ display: "grid", placeItems: "center", padding: 4, border: 0, background: "transparent", color: "#e6a49a" }}
        >
          <Trash2 size={19} />
        </button>
        <button
          type="button"
          onClick={() => setSaved(true)}
          style={{
            border: 0,
            borderRadius: 16,
            background: palette.button,
            color: palette.buttonInk,
            padding: "9px 13px",
            fontSize: 14,
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          <Check size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          {saved ? "Saved" : "Save"}
        </button>
      </header>
      <h1 style={{ margin: "0 0 17px", fontSize: 30, lineHeight: "36px", letterSpacing: "-0.7px" }}>
        Player details
      </h1>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 16,
          color: palette.accent,
          fontSize: 14,
          fontWeight: 800,
        }}
      >
        <button type="button" onClick={() => setAll(false)} style={textButtonStyle}>Collapse all</button>
        <button type="button" onClick={() => setAll(true)} style={textButtonStyle}>Expand all</button>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <section style={cardStyle}>
          <Disclosure
            title="Basic Info"
            summary="Augustus · #11 · Right foot · Goalkeeper"
            expanded={sectionOpen("Basic Info")}
            onToggle={() => toggle("Basic Info", openSections, setOpenSections)}
            tone={outerTone}
          />
          {sectionOpen("Basic Info") ? <div style={deepRowStyle}>Augustus · #11 · Right foot · Goalkeeper</div> : null}
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Position Fit"
            summary="Primary not set · Player 0 · Coach 1 · Top: GK 56 · LB 52 · RW 50 · CDM 44 · RB 44"
            expanded={sectionOpen("Position Fit")}
            onToggle={() => toggle("Position Fit", openSections, setOpenSections)}
            tone={outerTone}
            help
          />
          {sectionOpen("Position Fit") ? <div style={deepRowStyle}>Coach fit · Goalkeeper 56</div> : null}
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Player Ratings"
            summary="Overall 43 · 39 skills rated"
            expanded={sectionOpen("Player Ratings")}
            onToggle={() => toggle("Player Ratings", openSections, setOpenSections)}
            tone={outerTone}
            help
          />
          {sectionOpen("Player Ratings") ? (
            <div style={insetStyle}>
              {ratingNames.map(([name, value]) => (
                <div key={name}>
                  <Disclosure
                    title={name}
                    expanded={groupOpen(name)}
                    onToggle={() => toggle(name, openGroups, setOpenGroups)}
                    compact
                    tone={groupTone}
                  />
                  {groupOpen(name) ? (
                    <div style={deepRowStyle}>
                      <span>Speed</span>
                      <RatingBadge value={name === "Physical" ? 61 : value} />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

const textButtonStyle: React.CSSProperties = {
  padding: 0,
  border: 0,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
};

const deepRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  margin: "4px 0 0",
  padding: "8px 10px",
  minHeight: 39,
  boxSizing: "border-box",
  borderRadius: 10,
  background: palette.row,
  border: `1px solid ${palette.rowBorder}`,
  color: "#d2ddd3",
  fontSize: 12,
};
