import React from "react";
import { ChevronDown, ChevronUp, CircleHelp, Check } from "lucide-react";
import "./_group.css";

export type DepthRamp = {
  label: string;
  levelOne: string;
  levelTwo: string;
  levelThree: string;
};

const colors = {
  background: "var(--pc-background)",
  foreground: "var(--pc-foreground)",
  card: "var(--pc-card)",
  primary: "var(--pc-primary)",
  primaryForeground: "var(--pc-primary-foreground)",
  muted: "var(--pc-muted-foreground)",
  border: "var(--pc-border)",
};

function Disclosure({
  title,
  summary,
  fill,
  expanded = false,
  selected = false,
  compact = false,
}: {
  title: string;
  summary?: string;
  fill: string;
  expanded?: boolean;
  selected?: boolean;
  compact?: boolean;
}) {
  const Chevron = expanded ? ChevronUp : ChevronDown;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 9,
        minHeight: compact ? 46 : 58,
        padding: compact ? "7px 12px" : "8px 12px",
        borderRadius: 10,
        border: `1px solid ${selected ? colors.primary : colors.border}`,
        background: fill,
        color: colors.foreground,
        boxSizing: "border-box",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <strong style={{ fontSize: compact ? 16 : 18, lineHeight: "22px" }}>
            {title}
          </strong>
          {title === "Position Fit" || title === "Player Ratings" ? (
            <CircleHelp size={15} color={colors.primary} />
          ) : null}
        </div>
        {summary ? (
          <div
            style={{
              color: colors.muted,
              fontSize: 12,
              lineHeight: "17px",
              marginTop: 1,
            }}
          >
            {summary}
          </div>
        ) : null}
      </div>
      <Chevron size={18} color={selected ? colors.primary : colors.muted} />
    </div>
  );
}

export function DepthTierPreview({ ramp }: { ramp: DepthRamp }) {
  const groups = [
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
        <section
          style={{
            padding: 11,
            background: colors.card,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
          }}
        >
          <Disclosure
            title="Basic Info"
            summary="Augustus · #11 · Right foot · Goalkeeper"
            fill={ramp.levelOne}
          />
        </section>
        <section
          style={{
            padding: 11,
            background: colors.card,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
          }}
        >
          <Disclosure
            title="Position Fit"
            summary="Primary not set · Player 0 · Coach 1 · Top: GK 56 · LB 52 · RW 50"
            fill={ramp.levelOne}
          />
        </section>
        <section
          style={{
            padding: 11,
            background: colors.card,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
          }}
        >
          <Disclosure
            title="Player Ratings"
            summary="Overall 43 · 39 skills rated"
            fill={ramp.levelOne}
            expanded
            selected
          />
          <div
            style={{
              marginTop: 8,
              padding: 8,
              border: `1px solid ${colors.background}`,
              background: colors.background,
              borderRadius: 12,
              display: "grid",
              gap: 5,
            }}
          >
            {groups.map(([name, value], index) => (
              <div key={name}>
                <Disclosure
                  title={name}
                  fill={ramp.levelTwo}
                  expanded={index === 0}
                  selected={index === 0}
                  compact
                />
                {index === 0 ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      margin: "4px 0 0",
                      padding: "9px 10px",
                      borderRadius: 10,
                      background: ramp.levelThree,
                      border: `1px solid ${colors.border}`,
                      color: colors.muted,
                      fontSize: 12,
                    }}
                  >
                    <span>Speed</span>
                    <strong style={{ color: colors.foreground, fontSize: 14 }}>{value + 7}</strong>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>
      <div
        style={{
          marginTop: 12,
          textAlign: "center",
          color: colors.muted,
          fontSize: 11,
        }}
      >
        {ramp.label}
      </div>
    </main>
  );
}
