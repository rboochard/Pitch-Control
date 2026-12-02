import React from "react";
import "./_group.css";

export type RosterSurfaceTreatment = {
  page: string;
  panel: string;
  panelBorder: string;
  playerCard: string;
  playerBorder: string;
  selectedOutline: string;
  identity: string;
  section: string;
  sectionBorder: string;
  sectionTitle: string;
  ratingTile: string;
  ratingTileBorder: string;
  ratingLabel: string;
  valueText: string;
  values: string[];
  fact: string;
  factBorder: string;
  accentBar?: string;
  ratingSectionRule?: string;
};

const groups = [
  ["PHY", 61],
  ["OFF", 75],
  ["DEF", 74],
  ["TEC", 69],
  ["MEN", 70],
  ["GK", 87],
] as const;

const positions = [
  ["Primary", "GK · Goalkeeper"],
  ["Player-selected", "GK · Goalkeeper"],
  ["Coach-approved", "GK · Goalkeeper"],
] as const;

const playerFacts = [
  ["First name", "Avery"],
  ["Nickname", "Ace"],
  ["Last name", "Morgan"],
] as const;

export function RosterExpandedPlayerPreview({
  treatment,
  label,
  note,
}: {
  treatment: RosterSurfaceTreatment;
  label: string;
  note: string;
}) {
  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "18px 14px 24px",
        background: treatment.page,
        color: "var(--pc-foreground)",
        fontFamily: "var(--pc-font)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 470,
          margin: "0 auto",
          padding: 10,
          border: `1px solid ${treatment.panelBorder}`,
          borderRadius: 16,
          background: treatment.panel,
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 2px 8px",
            color: "var(--pc-foreground)",
          }}
        >
          <strong style={{ fontSize: 15 }}>Players</strong>
          <span style={{ fontSize: 12, color: "var(--pc-muted-foreground)" }}>14</span>
        </header>

        <article
          style={{
            position: "relative",
            minWidth: 0,
            overflow: "hidden",
            padding: 9,
            border: `1px solid ${treatment.selectedOutline}`,
            borderRadius: 14,
            background: treatment.playerCard,
          }}
        >
          {treatment.accentBar ? (
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: "0 auto 0 0",
                width: 3,
                background: treatment.accentBar,
              }}
            />
          ) : null}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              minWidth: 0,
              padding: "1px 2px 7px",
              borderBottom: treatment.ratingSectionRule
                ? `1px solid ${treatment.ratingSectionRule}`
                : undefined,
            }}
          >
            <div
              style={{
                flex: "0 0 44px",
                height: 40,
                display: "grid",
                placeItems: "center",
                borderRadius: 9,
                background: "var(--pc-primary-soft)",
                color: "var(--pc-primary)",
                fontSize: 17,
                fontWeight: 800,
              }}
            >
              #1
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 5, minWidth: 0 }}>
                <strong style={{ fontSize: 16 }}>Ace</strong>
                <span style={{ color: "var(--pc-primary)", fontSize: 11, fontWeight: 800 }}>GK</span>
                <span style={{ color: "var(--pc-muted-foreground)", fontSize: 11 }}>Goalkeeper</span>
              </div>
              <div style={{ color: "var(--pc-muted-foreground)", fontSize: 11, marginTop: 2 }}>
                Expanded player
              </div>
            </div>
            <strong
              style={{
                flex: "0 0 auto",
                padding: "4px 8px",
                borderRadius: 8,
                background: "#a3a61c",
                color: "#fff",
                fontSize: 17,
              }}
            >
              73
            </strong>
          </div>

          <section
            style={{
              marginTop: 8,
              minWidth: 0,
              padding: 8,
              borderRadius: 11,
              border: `1px solid ${treatment.sectionBorder}`,
              background: treatment.section,
            }}
          >
            <h2
              style={{
                margin: "0 0 7px",
                color: treatment.sectionTitle,
                fontSize: 14,
                lineHeight: "18px",
                fontWeight: 800,
              }}
            >
              Attribute ratings
            </h2>
            <div
              data-testid="rating-grid-preview"
              style={{
                width: "100%",
                minWidth: 0,
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: 6,
              }}
            >
              {groups.map(([group, value]) => (
                <div
                  key={group}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 4,
                    minWidth: 0,
                    padding: "5px 6px",
                    border: `1px solid ${treatment.ratingTileBorder}`,
                    borderRadius: 8,
                    background: treatment.ratingTile,
                  }}
                >
                  <span
                    style={{
                      minWidth: 0,
                      overflow: "hidden",
                      color: treatment.ratingLabel,
                      fontSize: 10,
                      lineHeight: "12px",
                      fontWeight: 800,
                    }}
                  >
                    {group}
                  </span>
                  <span
                    style={{
                      flex: "0 0 25px",
                      height: 24,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 6,
                      background: value < 65 ? "#c28d18" : value < 74 ? "#a3a61c" : "#75ad6c",
                      color: "#102117",
                      fontSize: 12,
                      fontWeight: 800,
                    }}
                  >
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section
            style={{
              marginTop: 8,
              minWidth: 0,
              padding: 8,
              borderRadius: 11,
              border: `1px solid ${treatment.sectionBorder}`,
              background: treatment.section,
            }}
          >
            <h2
              style={{
                margin: "0 0 7px",
                color: treatment.sectionTitle,
                fontSize: 14,
                lineHeight: "18px",
                fontWeight: 800,
              }}
            >
              Positions
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
              {positions.map(([title, value]) => (
                <div
                  key={title}
                  style={{
                    minWidth: 0,
                    padding: "7px 8px",
                    borderRadius: 8,
                    border: `1px solid ${treatment.factBorder}`,
                    background: treatment.fact,
                  }}
                >
                  <div style={{ color: "var(--pc-muted-foreground)", fontSize: 10, marginBottom: 4 }}>{title}</div>
                  <strong style={{ display: "block", color: treatment.valueText, fontSize: 11, lineHeight: "14px" }}>{value}</strong>
                </div>
              ))}
            </div>
          </section>
        </article>
      </div>
      <div
        style={{
          maxWidth: 470,
          margin: "10px auto 0",
          padding: "0 2px",
          color: "var(--pc-muted-foreground)",
          fontSize: 11,
          lineHeight: "16px",
        }}
      >
        <strong style={{ color: "var(--pc-foreground)" }}>{label}.</strong> {note}
      </div>
    </main>
  );
}
