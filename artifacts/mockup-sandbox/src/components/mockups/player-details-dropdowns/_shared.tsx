import React from "react";
import { ChevronDown, ChevronUp, CircleHelp, Trash2, Check } from "lucide-react";
import "./_group.css";

export type Treatment = {
  name: string;
  collapsedFill: string;
  expandedFill: string;
  border: string;
  expandedBorder: string;
  accent?: string;
  accentWhenExpanded?: boolean;
  transparent?: boolean;
};

const colors = {
  background: "var(--pc-background)",
  foreground: "var(--pc-foreground)",
  card: "var(--pc-card)",
  primary: "var(--pc-primary)",
  primaryForeground: "var(--pc-primary-foreground)",
  primarySoft: "var(--pc-primary-soft)",
  secondary: "var(--pc-secondary)",
  mutedForeground: "var(--pc-muted-foreground)",
  border: "var(--pc-border)",
};

const current: Treatment = {
  name: "Current",
  collapsedFill: colors.secondary,
  expandedFill: colors.primarySoft,
  border: colors.border,
  expandedBorder: colors.primary,
};

function Disclosure({
  title,
  summary,
  expanded = false,
  treatment,
  compact = false,
  children,
}: {
  title: string;
  summary?: string;
  expanded?: boolean;
  treatment: Treatment;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const Icon = expanded ? ChevronUp : ChevronDown;
  const style: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: compact ? 10 : 8,
    minHeight: compact ? 44 : 56,
    padding: compact ? "7px 12px" : "8px 12px",
    color: colors.foreground,
    background: treatment.transparent
      ? colors.card
      : expanded
        ? treatment.expandedFill
        : treatment.collapsedFill,
    border: `1px solid ${expanded ? treatment.expandedBorder : treatment.border}`,
    borderRadius: 10,
    position: "relative",
    overflow: "hidden",
    boxSizing: "border-box",
  };
  return (
    <div>
      <div style={style}>
        {treatment.accent && (!treatment.accentWhenExpanded || expanded) ? (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: "0 auto 0 0",
              width: 4,
              background: treatment.accent,
            }}
          />
        ) : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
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
              <CircleHelp size={16} color={colors.primary} />
            ) : null}
          </div>
          {summary ? (
            <div
              style={{
                color: colors.mutedForeground,
                fontSize: 12,
                lineHeight: "17px",
                marginTop: 1,
                overflowWrap: "anywhere",
              }}
            >
              {summary}
            </div>
          ) : null}
        </div>
        <Icon size={19} color={expanded ? colors.primary : colors.mutedForeground} />
      </div>
      {children}
    </div>
  );
}

function RatingBadge({ value }: { value: number }) {
  const color = value >= 55 ? "#b8890e" : "#bb5a13";
  return (
    <span
      style={{
        minWidth: 47,
        padding: "6px 8px",
        textAlign: "center",
        borderRadius: 10,
        background: color,
        color: "#fff",
        fontSize: 15,
        fontWeight: 800,
      }}
    >
      {value}
    </span>
  );
}

export function PlayerDetailsPreview({ treatment = current }: { treatment?: Treatment }) {
  const cardStyle: React.CSSProperties = {
    padding: 11,
    background: colors.card,
    border: `1px solid ${colors.border}`,
    borderRadius: 16,
  };
  const insetStyle: React.CSSProperties = {
    marginTop: 8,
    padding: 8,
    border: `1px solid ${colors.background}`,
    background: colors.background,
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
        minHeight: "100vh",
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
              color: colors.mutedForeground,
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 1.5,
            }}
          >
            PLAYER PROFILE
          </div>
          <div style={{ fontSize: 19, fontWeight: 800, marginTop: 2 }}>Gus</div>
        </div>
        <Trash2 size={19} color="#ff827a" />
        <button
          style={{
            border: 0,
            borderRadius: 16,
            background: colors.primary,
            color: colors.primaryForeground,
            padding: "9px 13px",
            fontSize: 14,
            fontWeight: 800,
          }}
        >
          <Check size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          Save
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
        <span>Collapse all</span>
        <span>Expand all</span>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <section style={cardStyle}>
          <Disclosure
            title="Basic Info"
            summary="Augustus · #11 · Right foot · Goalkeeper"
            treatment={treatment}
          />
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Position Fit"
            summary="Primary not set · Player 0 · Coach 1 · Top: GK 56 · LB 52 · RW 50 · CDM 44 · RB 44"
            treatment={treatment}
          />
        </section>
        <section style={cardStyle}>
          <Disclosure
            title="Player Ratings"
            summary="Overall 43 · 39 skills rated"
            expanded
            treatment={treatment}
          />
          <div style={insetStyle}>
            {ratingNames.map(([name, value], index) => (
              <Disclosure
                key={name}
                title={name}
                expanded={index === 0}
                compact
                treatment={treatment}
              >
                {index === 0 ? (
                  <div
                    style={{
                      margin: "4px 0 0",
                      padding: "9px 10px",
                      borderRadius: 10,
                      background: colors.card,
                      border: `1px solid ${colors.border}`,
                      color: colors.mutedForeground,
                      fontSize: 12,
                    }}
                  >
                    Speed <strong style={{ color: colors.foreground, float: "right" }}>61</strong>
                  </div>
                ) : null}
              </Disclosure>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
