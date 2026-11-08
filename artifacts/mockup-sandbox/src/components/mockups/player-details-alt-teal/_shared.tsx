import React, { useState } from "react";
import { ChevronDown, ChevronUp, CircleHelp, Trash2, Check } from "lucide-react";
import "../player-details-dropdowns/_group.css";

type Depth = "section" | "group";

const colors = {
  background: "#111b15",
  foreground: "#f0f4ed",
  card: "#1b2a20",
  button: "#26372b",
  groupButton: "#293b2e",
  inset: "#17231a",
  row: "#1b2a20",
  primary: "#81c997",
  primaryForeground: "#111b15",
  muted: "#a2b1a5",
  border: "#394b3d",
  deepBorder: "#304236",
  rowBorder: "#34473a",
};

function Disclosure({
  title,
  summary,
  expanded,
  depth,
  onToggle,
  children,
}: {
  title: string;
  summary?: string;
  expanded: boolean;
  depth: Depth;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  const Icon = expanded ? ChevronUp : ChevronDown;
  const fill = depth === "section" ? colors.button : colors.groupButton;
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        style={{
          display: "flex",
          width: "100%",
          alignItems: "center",
          gap: 9,
          minHeight: depth === "group" ? 44 : 56,
          padding: depth === "group" ? "7px 12px" : "8px 12px",
          color: colors.foreground,
          background: fill,
          border: `1px solid ${expanded ? colors.primary : depth === "group" ? colors.deepBorder : colors.border}`,
          borderRadius: 10,
          position: "relative",
          overflow: "hidden",
          boxSizing: "border-box",
          textAlign: "left",
          font: "inherit",
          cursor: "pointer",
        }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <strong
              style={{
                fontSize: depth === "group" ? 17 : 18,
                lineHeight: "22px",
                letterSpacing: "-0.3px",
              }}
            >
              {title}
            </strong>
            {title === "Position Fit" || title === "Player Ratings" ? (
              <CircleHelp size={16} color={colors.primary} />
            ) : null}
          </span>
          {summary ? (
            <span
              style={{
                display: "block",
                color: colors.muted,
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
        <Icon size={19} color={expanded ? colors.primary : colors.muted} />
      </button>
      {expanded ? children : null}
    </div>
  );
}

function RatingBadge({ value }: { value: number }) {
  const color = value >= 55 ? "#a67c18" : "#a65328";
  return (
    <span
      style={{
        minWidth: 47,
        padding: "6px 8px",
        textAlign: "center",
        borderRadius: 10,
        background: color,
        color: "#fffaf0",
        fontSize: 15,
        fontWeight: 800,
      }}
    >
      {value}
    </span>
  );
}

export function PlayerDetailsPreview() {
  const [openSections, setOpenSections] = useState({
    basic: false,
    position: false,
    ratings: true,
  });
  const [openGroups, setOpenGroups] = useState([true, false, false, false, false, false]);
  const [saved, setSaved] = useState(false);
  const ratingNames = [
    ["Physical", 54],
    ["Offense", 40],
    ["Defense", 38],
    ["Technical", 41],
    ["Mental", 33],
    ["Goalkeeper", 54],
  ] as const;
  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }));
  };
  const setAll = (expanded: boolean) => {
    setOpenSections({ basic: expanded, position: expanded, ratings: expanded });
    setOpenGroups(ratingNames.map((_, index) => expanded || index === 0));
  };

  const cardStyle: React.CSSProperties = {
    padding: 11,
    background: colors.card,
    border: `1px solid ${colors.border}`,
    borderRadius: 16,
  };
  const insetStyle: React.CSSProperties = {
    marginTop: 8,
    padding: 8,
    border: `1px solid ${colors.deepBorder}`,
    boxShadow: `inset 0 1px 0 ${colors.border}`,
    background: colors.inset,
    borderRadius: 12,
    display: "grid",
    gap: 5,
  };

  return (
    <main
      style={{
        minHeight: "100dvh",
        boxSizing: "border-box",
        padding: "22px 16px 26px",
        background: colors.background,
        color: colors.foreground,
        fontFamily: "var(--pc-font)",
      }}
    >
      <header style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1 }}>
          <div
            style={{
              color: colors.muted,
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 1.5,
            }}
          >
            PLAYER PROFILE
          </div>
          <div style={{ fontSize: 19, fontWeight: 800, marginTop: 2 }}>Gus</div>
        </div>
        <button
          type="button"
          aria-label="Delete player"
          onClick={() => window.alert("Delete Gus from the roster?")}
          style={{ border: 0, background: "transparent", padding: 5, cursor: "pointer" }}
        >
          <Trash2 size={19} color="#ff827a" />
        </button>
        <button
          type="button"
          onClick={() => setSaved(true)}
          style={{
            border: 0,
            borderRadius: 16,
            background: colors.primary,
            color: colors.primaryForeground,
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
      <h1
        style={{
          margin: "0 0 17px",
          fontSize: 30,
          lineHeight: "36px",
          letterSpacing: "-0.7px",
        }}
      >
        Player details
      </h1>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 16,
          color: colors.primary,
          fontSize: 14,
          fontWeight: 800,
        }}
      >
        <button type="button" onClick={() => setAll(false)} style={controlStyle}>
          Collapse all
        </button>
        <button type="button" onClick={() => setAll(true)} style={controlStyle}>
          Expand all
        </button>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <section style={cardStyle}>
          <Disclosure
            title="Basic Info"
            summary="Augustus · #11 · Right foot · Goalkeeper"
            expanded={openSections.basic}
            onToggle={() => toggleSection("basic")}
            depth="section"
          />
          {openSections.basic ? (
            <div style={detailWellStyle}>
              Name <strong style={{ float: "right", color: colors.foreground }}>Augustus</strong>
              <br />
              Shirt number <strong style={{ float: "right", color: colors.foreground }}>11</strong>
            </div>
          ) : null}
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Position Fit"
            summary="Primary not set · Player 0 · Coach 1 · Top: GK 56 · LB 52 · RW 50 · CDM 44 · RB 44"
            expanded={openSections.position}
            onToggle={() => toggleSection("position")}
            depth="section"
          />
          {openSections.position ? (
            <div style={detailWellStyle}>
              Primary position <strong style={{ float: "right", color: colors.foreground }}>Not set</strong>
            </div>
          ) : null}
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Player Ratings"
            summary="Overall 43 · 39 skills rated"
            expanded={openSections.ratings}
            onToggle={() => toggleSection("ratings")}
            depth="section"
          />
          {openSections.ratings ? (
            <div style={insetStyle}>
              {ratingNames.map(([name, value], index) => (
                <Disclosure
                  key={name}
                  title={name}
                  expanded={openGroups[index]}
                  onToggle={() =>
                    setOpenGroups((current) =>
                      current.map((isOpen, groupIndex) => (groupIndex === index ? !isOpen : isOpen)),
                    )
                  }
                  depth="group"
                >
                  {index === 0 ? (
                    <div
                      style={{
                        margin: "4px 0 0",
                        padding: "9px 10px",
                        borderRadius: 10,
                        background: colors.row,
                         border: `1px solid ${colors.rowBorder}`,
                         boxShadow: `inset 0 1px 0 ${colors.deepBorder}`,
                        color: colors.muted,
                        fontSize: 12,
                      }}
                    >
                      Speed <RatingBadge value={61} />
                    </div>
                  ) : null}
                </Disclosure>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

const controlStyle: React.CSSProperties = {
  border: 0,
  padding: 0,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
};

const detailWellStyle: React.CSSProperties = {
  marginTop: 8,
  padding: "10px 12px",
  borderRadius: 10,
  background: colors.inset,
  border: `1px solid ${colors.deepBorder}`,
  boxShadow: `inset 0 1px 0 ${colors.border}`,
  color: colors.muted,
  fontSize: 12,
  lineHeight: "24px",
};
