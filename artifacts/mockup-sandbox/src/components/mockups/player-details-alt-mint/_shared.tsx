import React, { useState } from "react";
import { ChevronDown, ChevronUp, CircleHelp, Trash2, Check } from "lucide-react";
import "../player-details-dropdowns/_group.css";

type LayerTreatment = {
  fill: string;
  border: string;
  expandedBorder: string;
  icon: string;
};

const palette = {
  canvas: "#111b15",
  foreground: "#f0f4ed",
  muted: "#a2b1a5",
  section: "#26372b",
  sectionInk: "#f0f4ed",
  sectionMuted: "#a2b1a5",
  well: "#1b2a20",
  wellBorder: "#394b3d",
  group: "#2b3d30",
  groupInk: "#f0f4ed",
  groupMuted: "#a2b1a5",
  inner: "#202e24",
  innerBorder: "#394b3d",
  mint: "#81c997",
  danger: "#ff9b8e",
};

const sectionTreatment: LayerTreatment = {
  fill: palette.section,
  border: "#394b3d",
  expandedBorder: palette.mint,
  icon: palette.sectionMuted,
};

const groupTreatment: LayerTreatment = {
  fill: palette.group,
  border: "#394b3d",
  expandedBorder: palette.mint,
  icon: palette.groupMuted,
};

function Disclosure({
  title,
  summary,
  expanded = false,
  treatment,
  compact = false,
  onClick,
  children,
}: {
  title: string;
  summary?: string;
  expanded?: boolean;
  treatment: LayerTreatment;
  compact?: boolean;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  const Icon = expanded ? ChevronUp : ChevronDown;
  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        aria-expanded={expanded}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: compact ? 10 : 8,
          minHeight: compact ? 44 : 56,
          padding: compact ? "7px 12px" : "8px 12px",
          color: compact ? palette.groupInk : palette.sectionInk,
          background: treatment.fill,
          border: `1px solid ${expanded ? treatment.expandedBorder : treatment.border}`,
          borderRadius: 10,
          boxSizing: "border-box",
          textAlign: "left",
          cursor: "pointer",
          fontFamily: "inherit",
          boxShadow: expanded ? "inset 0 0 0 1px rgba(19, 68, 43, 0.12)" : "none",
        }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <strong
              style={{
                fontSize: compact ? 17 : 18,
                lineHeight: "22px",
                letterSpacing: "-0.3px",
              }}
            >
              {title}
            </strong>
            {title === "Position Fit" || title === "Player Ratings" ? (
              <CircleHelp size={16} color={palette.muted} />
            ) : null}
          </span>
          {summary ? (
            <span
              style={{
                display: "block",
                color: palette.sectionMuted,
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
        <Icon size={19} color={expanded ? palette.mint : treatment.icon} />
      </button>
      {children}
    </div>
  );
}

function RatingBadge({ value }: { value: number }) {
  const color = value >= 55 ? "#314f3a" : "#3c3329";
  return (
    <span
      style={{
        minWidth: 47,
        padding: "6px 8px",
        textAlign: "center",
        borderRadius: 10,
        background: color,
        color: palette.foreground,
        border: "1px solid #394b3d",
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
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Physical: true,
  });
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }));
  };
  const setAll = (expanded: boolean) => {
    setOpenSections({ basic: expanded, position: expanded, ratings: expanded });
    setOpenGroups(
      expanded
        ? { Physical: true, Offense: true, Defense: true, Technical: true, Mental: true, Goalkeeper: true }
        : {},
    );
  };

  const cardStyle: React.CSSProperties = {
    padding: 11,
    background: "#1b2a20",
    border: "1px solid #394b3d",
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
          <div
            style={{
              color: palette.muted,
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
          onClick={() => setConfirmDelete((value) => !value)}
          aria-label="Delete player"
          style={{ background: "transparent", border: 0, padding: 5, cursor: "pointer" }}
        >
          <Trash2 size={19} color={palette.danger} />
        </button>
        <button
          type="button"
          onClick={() => setSaved(true)}
          style={{
            border: 0,
            borderRadius: 16,
            background: palette.mint,
            color: "#102117",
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
      {confirmDelete ? (
        <div
          role="status"
          style={{
            marginBottom: 10,
            padding: "9px 11px",
            borderRadius: 10,
            background: "#3c2a25",
            border: "1px solid #a05e4d",
            color: "#ffe3d9",
            fontSize: 12,
          }}
        >
          Delete Gus? Player removal is not available in this preview.
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            style={{ marginLeft: 8, color: "#ffd1c3", background: "transparent", border: 0, textDecoration: "underline", cursor: "pointer" }}
          >
            Cancel
          </button>
        </div>
      ) : null}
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
           color: palette.muted,
          fontSize: 14,
          fontWeight: 800,
        }}
      >
        <button type="button" onClick={() => setAll(false)} style={actionStyle}>Collapse all</button>
        <button type="button" onClick={() => setAll(true)} style={actionStyle}>Expand all</button>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <section style={cardStyle}>
          <Disclosure
            title="Basic Info"
            summary="Augustus · #11 · Right foot · Goalkeeper"
            expanded={openSections.basic}
            treatment={sectionTreatment}
            onClick={() => toggleSection("basic")}
          />
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Position Fit"
            summary="Primary not set · Player 0 · Coach 1 · Top: GK 56 · LB 52 · RW 50 · CDM 44 · RB 44"
            expanded={openSections.position}
            treatment={sectionTreatment}
            onClick={() => toggleSection("position")}
          />
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Player Ratings"
            summary="Overall 43 · 39 skills rated"
            expanded={openSections.ratings}
            treatment={sectionTreatment}
            onClick={() => toggleSection("ratings")}
          />
          {openSections.ratings ? (
            <div style={insetStyle}>
              {ratingNames.map(([name, value]) => {
                const expanded = Boolean(openGroups[name]);
                return (
                  <Disclosure
                    key={name}
                    title={name}
                    expanded={expanded}
                    compact
                    treatment={groupTreatment}
                    onClick={() => setOpenGroups((current) => ({ ...current, [name]: !current[name] }))}
                  >
                    {expanded ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          margin: "4px 0 0",
                          padding: "8px 10px",
                          borderRadius: 10,
                          background: palette.inner,
                          border: `1px solid ${palette.innerBorder}`,
                          color: "#d9efe0",
                          fontSize: 12,
                        }}
                      >
                        <span>Speed</span>
                        <RatingBadge value={name === "Physical" ? 61 : value} />
                      </div>
                    ) : null}
                  </Disclosure>
                );
              })}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

const actionStyle: React.CSSProperties = {
  padding: 0,
  border: 0,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
};
