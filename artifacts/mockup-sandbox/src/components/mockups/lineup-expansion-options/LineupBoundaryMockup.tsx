import React, { useState } from "react";

const C = {
  background: "#111b15",
  card: "#1b2a20",
  button: "#26372b",
  border: "#394b3d",
  foreground: "#f0f4ed",
  muted: "#a2b1a5",
  primary: "#81c997",
  primaryForeground: "#102117",
  open: "#314f3a",
};

export type BoundaryStyle = "none" | "bottom" | "rail" | "paired" | "accent";

function Chevron({ open = false }: { open?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: 7,
        height: 7,
        borderRight: `1.5px solid ${C.muted}`,
        borderBottom: `1.5px solid ${C.muted}`,
        transform: open ? "rotate(225deg) translateY(-1px)" : "rotate(45deg) translateY(-1px)",
        display: "inline-block",
        flexShrink: 0,
        margin: open ? "4px 2px 0 0" : "0 2px 4px 0",
      }}
    />
  );
}

function PitchPreview() {
  const players = [
    { x: 50, y: 17, no: "1", name: "Mia" },
    { x: 22, y: 38, no: "4", name: "Ava" },
    { x: 42, y: 37, no: "5", name: "Noah" },
    { x: 62, y: 37, no: "8", name: "Leo" },
    { x: 81, y: 38, no: "2", name: "Ivy" },
    { x: 34, y: 61, no: "6", name: "Eli" },
    { x: 53, y: 59, no: "10", name: "Zoe" },
    { x: 72, y: 61, no: "7", name: "Kai" },
    { x: 21, y: 81, no: "11", name: "Ben" },
    { x: 50, y: 82, no: "9", name: "Sam" },
    { x: 79, y: 81, no: "3", name: "Max" },
  ];

  return (
    <div
      style={{
        height: 164,
        marginTop: 10,
        position: "relative",
        overflow: "hidden",
        border: "1px solid #54745e",
        borderRadius: 10,
        background: "linear-gradient(145deg, #234c37, #2b5b40)",
      }}
    >
      <div style={{ position: "absolute", inset: 8, border: "1px solid rgba(231,244,232,.5)", borderRadius: 4 }} />
      <div style={{ position: "absolute", left: 8, right: 8, top: "50%", borderTop: "1px solid rgba(231,244,232,.35)" }} />
      <div style={{ position: "absolute", width: 39, height: 39, border: "1px solid rgba(231,244,232,.35)", borderRadius: "50%", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }} />
      {players.map((player) => (
        <div
          key={player.name}
          style={{
            position: "absolute",
            left: `${player.x}%`,
            top: `${player.y}%`,
            transform: "translate(-50%,-50%)",
            display: "grid",
            justifyItems: "center",
            gap: 2,
            zIndex: 1,
          }}
        >
          <span style={{ width: 25, height: 25, borderRadius: 8, background: "#eef2eb", color: "#26372b", display: "grid", placeItems: "center", fontSize: 10, fontWeight: 800, boxShadow: "0 2px 5px #10201666" }}>{player.no}</span>
          <span style={{ color: "#f0f4ed", fontSize: 8, fontWeight: 650, textShadow: "0 1px 2px #102016" }}>{player.name}</span>
        </div>
      ))}
    </div>
  );
}

export function LineupBoundaryMockup({ separator }: { separator: BoundaryStyle }) {
  const [selected, setSelected] = useState(["First name"]);
  const [activeMenu, setActiveMenu] = useState("Display");
  const [open, setOpen] = useState({ labels: true, shape: false, field: false });

  const toggleChoice = (label: string) =>
    setSelected((current) => current.includes(label) ? current.filter((item) => item !== label) : [...current, label]);

  const disclosure = (id: "labels" | "shape" | "field", title: string, summary: string) => {
    const expanded = open[id];
    return (
      <button
        key={id}
        type="button"
        aria-expanded={expanded}
        onClick={() => setOpen((current) => ({ ...current, [id]: !current[id] }))}
        style={{
          width: "100%",
          minHeight: 42,
          padding: "0 12px",
          display: "flex",
          alignItems: "center",
          gap: 8,
          border: `1px solid ${expanded ? C.primary : C.border}`,
          borderRadius: 10,
          background: expanded ? C.open : C.button,
          color: C.foreground,
          textAlign: "left",
          font: "inherit",
          cursor: "pointer",
          boxSizing: "border-box",
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700 }}>{title}</span>
        <span style={{ flex: 1 }} />
        <span style={{ maxWidth: 132, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: C.muted, fontSize: 11.5 }}>{summary}</span>
        <Chevron open={expanded} />
      </button>
    );
  };

  const choices = ["First name", "Last name", "Number", "Position"];
  const sectionBottom = separator === "bottom"
    ? "#52685a"
    : separator === "paired"
      ? C.border
      : "transparent";

  return (
    <main
      style={{
        minHeight: "100dvh",
        width: "100%",
        boxSizing: "border-box",
        padding: "16px 16px 24px",
        background: C.background,
        color: C.foreground,
        fontFamily: '"DM Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <div style={{ maxWidth: 390, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: C.muted, fontSize: 9, fontWeight: 700, letterSpacing: ".08em", margin: "0 2px 7px" }}>
          <span>SATURDAY · 10:30 AM</span>
          <span>U12 · HARBOR FC</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 13 }}>
          <div>
            <div style={{ fontSize: 22, lineHeight: "26px", fontWeight: 750, letterSpacing: "-.03em" }}>Lineup</div>
            <div style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>U12 · Harbor FC · 4–3–3</div>
          </div>
          <button type="button" style={{ minHeight: 34, padding: "0 12px", border: `1px solid ${C.border}`, borderRadius: 10, background: C.card, color: C.foreground, fontSize: 11, fontWeight: 650 }}>Edit lineup</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 7, marginBottom: 12 }}>
          {["Formation", "Adjust", "Display"].map((name) => {
            const active = activeMenu === name;
            return (
              <button
                type="button"
                key={name}
                aria-expanded={active}
                onClick={() => setActiveMenu(name)}
                style={{
                  height: 40,
                  border: `1px solid ${active ? C.primary : C.border}`,
                  borderRadius: 10,
                  background: active ? C.button : C.card,
                  color: C.foreground,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {name} <span style={{ color: C.muted, marginLeft: 4 }}>{active ? "⌃" : "⌄"}</span>
              </button>
            );
          })}
        </div>

        {activeMenu === "Display" && (
          <section
            aria-label="Display options expanded directly on the page background"
            style={{
              position: "relative",
              padding: separator === "rail" ? "0 0 0 11px" : 0,
              borderTop: separator === "paired" ? `1px solid ${C.border}` : "1px solid transparent",
              borderBottom: `1px solid ${sectionBottom}`,
              paddingBottom: 12,
              marginBottom: 12,
              boxSizing: "border-box",
            }}
          >
            {separator === "rail" && (
              <div aria-hidden="true" style={{ position: "absolute", left: 0, top: 4, bottom: 14, width: 2, background: C.primary, borderRadius: 2 }} />
            )}
            <div style={{ display: "grid", gap: 7 }}>
              {disclosure("labels", "Labels", selected.length ? selected.join(" · ") : "Off")}
              {open.labels && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 5, padding: "1px 0 3px" }}>
                  {choices.map((label) => {
                    const isSelected = selected.includes(label);
                    return (
                      <button
                        type="button"
                        key={label}
                        aria-pressed={isSelected}
                        onClick={() => toggleChoice(label)}
                        style={{
                          height: 36,
                          minWidth: 0,
                          padding: "0 3px",
                          border: `1px solid ${isSelected ? C.primary : C.border}`,
                          borderRadius: 9,
                          background: isSelected ? C.primary : C.button,
                          color: isSelected ? C.primaryForeground : C.foreground,
                          fontSize: 10.5,
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
              {disclosure("shape", "Player shape", "Jersey")}
              {open.shape && (
                <div style={{ display: "flex", gap: 6, padding: "1px 0 3px" }}>
                  {["Jersey", "Circle"].map((label) => (
                    <button key={label} type="button" style={{ height: 36, flex: 1, border: `1px solid ${C.border}`, borderRadius: 9, background: C.button, color: C.foreground, fontSize: 11, fontWeight: 650 }}>{label}</button>
                  ))}
                </div>
              )}
              {disclosure("field", "Field", "Grass")}
              {open.field && (
                <div style={{ display: "flex", gap: 6, padding: "1px 0 3px" }}>
                  {["Theme", "Grass"].map((label) => (
                    <button key={label} type="button" style={{ height: 36, flex: 1, border: `1px solid ${label === "Grass" ? C.primary : C.border}`, borderRadius: 9, background: label === "Grass" ? C.primary : C.button, color: label === "Grass" ? C.primaryForeground : C.foreground, fontSize: 11, fontWeight: 650 }}>{label}</button>
                  ))}
                </div>
              )}
            </div>

            <div aria-hidden="true" style={{ height: 3, position: "absolute", left: 0, right: 0, bottom: -2, pointerEvents: "none" }}>
              {separator === "accent" && <div style={{ width: 44, height: 3, borderRadius: 3, background: C.primary, margin: "0 auto" }} />}
              {separator === "rail" && <div style={{ position: "absolute", left: 0, width: 8, height: 3, borderRadius: 3, background: C.primary }} />}
            </div>
          </section>
        )}

        <section style={{ border: `1px solid ${C.border}`, borderRadius: 15, background: C.card, padding: 12, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 750 }}>Roster Fit</div>
            <div style={{ color: C.primary, fontSize: 12, fontWeight: 750 }}>8.4 <span style={{ color: C.muted, fontWeight: 500 }}>/ 10</span></div>
          </div>
          <div style={{ color: C.muted, fontSize: 10.5, marginTop: 3 }}>4–3–3 · starting shape</div>
          <div style={{ display: "flex", gap: 4, marginTop: 9 }}>
            {Array.from({ length: 10 }, (_, i) => <span key={i} style={{ height: 4, flex: 1, borderRadius: 4, background: i < 8 ? C.primary : C.button }} />)}
          </div>
          <div style={{ color: C.muted, fontSize: 10, marginTop: 7 }}>Strong fit across the midfield · 2 open positions</div>
        </section>

        <section style={{ border: `1px solid ${C.border}`, borderRadius: 15, background: C.card, padding: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 750 }}>Starting lineup</div>
            <div style={{ color: C.muted, fontSize: 11 }}>4–3–3 · Edit</div>
          </div>
          <PitchPreview />
        </section>
      </div>
    </main>
  );
}
