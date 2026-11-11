import React, { useState } from "react";

const palette = {
  background: "#111b15",
  card: "#1b2a20",
  secondary: "#26372b",
  border: "#394b3d",
  foreground: "#f0f4ed",
  muted: "#a2b1a5",
  selected: "#81c997",
  selectedText: "#102117",
};

type Section = "labels" | "shape" | "field";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 160ms ease" }}
    >
      <path d="m4 6 4 4 4-4" stroke={palette.muted} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DividerBreak() {
  const [activeMenu, setActiveMenu] = useState<"Formation" | "Adjust" | "Display">("Display");
  const [menuOpen, setMenuOpen] = useState(true);
  const [expanded, setExpanded] = useState<Record<Section, boolean>>({
    labels: true,
    shape: false,
    field: false,
  });
  const [selected, setSelected] = useState(["First name"]);
  const [playerShape, setPlayerShape] = useState("Jersey");
  const [fieldStyle, setFieldStyle] = useState("Grass");

  const toggleLabel = (label: string) => {
    setSelected((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  const sectionButton = (id: Section, title: string, summary: string) => (
    <button
      key={id}
      type="button"
      aria-expanded={expanded[id]}
      onClick={() => setExpanded((current) => ({ ...current, [id]: !current[id] }))}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: 9,
        minHeight: 44,
        padding: "0 12px",
        border: `1px solid ${expanded[id] ? palette.selected : palette.border}`,
        borderRadius: 10,
        background: expanded[id] ? "#314f3a" : palette.secondary,
        color: palette.foreground,
        textAlign: "left",
        cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      <span style={{ fontSize: 15, fontWeight: 650, letterSpacing: "-0.01em" }}>{title}</span>
      <span style={{ flex: 1 }} />
      <span style={{ color: palette.muted, fontSize: 12.5, fontWeight: 550, whiteSpace: "nowrap" }}>{summary}</span>
      <Chevron open={expanded[id]} />
    </button>
  );

  const choiceButton = (label: string) => {
    const isSelected = selected.includes(label);
    return (
      <button
        type="button"
        key={label}
        aria-pressed={isSelected}
        onClick={() => toggleLabel(label)}
        style={{
          flex: "1 1 0",
          minWidth: 0,
          height: 38,
          borderRadius: 9,
          border: `${isSelected ? 1 : 1.5}px solid ${isSelected ? palette.selected : palette.border}`,
          background: isSelected ? palette.selected : "transparent",
          color: isSelected ? palette.selectedText : palette.foreground,
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          fontFamily: "inherit",
          padding: "0 4px",
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <main
      style={{
        minHeight: "100dvh",
        boxSizing: "border-box",
        background: palette.background,
        color: palette.foreground,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "28px 16px",
        fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <section
        aria-label="Pitch Control lineup display preview"
        style={{
          width: "100%",
          maxWidth: 390,
          padding: 12,
          borderRadius: 18,
          background: palette.card,
          border: `1px solid ${palette.border}`,
          boxShadow: "0 18px 48px rgba(0,0,0,.22)",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", gap: 7, marginBottom: 13 }}>
          {(["Formation", "Adjust", "Display"] as const).map((item) => {
            const isActive = item === activeMenu;
            return (
              <button
                type="button"
                key={item}
                aria-expanded={isActive && menuOpen}
                onClick={() => {
                  if (item === activeMenu) setMenuOpen((open) => !open);
                  else {
                    setActiveMenu(item);
                    setMenuOpen(true);
                  }
                }}
                style={{
                  flex: 1,
                  height: 40,
                  borderRadius: 10,
                  border: `1px solid ${isActive && menuOpen ? palette.selected : palette.border}`,
                  background: isActive && menuOpen ? palette.secondary : palette.card,
                  color: palette.foreground,
                  fontSize: 13.5,
                  fontWeight: 650,
                  fontFamily: "inherit",
                  cursor: "pointer",
                  transition: "background 140ms ease, border-color 140ms ease",
                }}
              >
                {item}
              </button>
            );
          })}
        </div>

        {activeMenu === "Display" && menuOpen && (
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {sectionButton("labels", "Labels", "First name")}
              {expanded.labels && (
                <div
                  style={{
                    padding: "10px 0 2px",
                    margin: "0 2px 2px",
                    borderTop: `1px solid ${palette.border}`,
                  }}
                >
                  <div style={{ display: "flex", gap: 6 }}>
                    {["First name", "Last name", "Number", "Position"].map(choiceButton)}
                  </div>
                </div>
              )}
              {sectionButton("shape", "Player shape", playerShape)}
              {expanded.shape && (
                <div style={{ padding: "11px 0 5px", margin: "0 2px 2px", borderTop: `1px solid ${palette.border}` }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    {["Jersey", "Circle"].map((label) => (
                      <button
                        type="button"
                        key={label}
                        aria-pressed={playerShape === label}
                        onClick={() => setPlayerShape(label)}
                        style={{
                          flex: 1,
                          height: 38,
                          borderRadius: 9,
                          border: `1px solid ${playerShape === label ? palette.selected : palette.border}`,
                          background: playerShape === label ? palette.selected : "transparent",
                          color: playerShape === label ? palette.selectedText : palette.foreground,
                          fontSize: 13,
                          fontWeight: 600,
                          fontFamily: "inherit",
                          cursor: "pointer",
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {sectionButton("field", "Field", fieldStyle)}
              {expanded.field && (
                <div style={{ padding: "11px 0 5px", margin: "0 2px 2px", borderTop: `1px solid ${palette.border}` }}>
                  <div style={{ display: "flex", gap: 6 }}>
                    {["Theme", "Grass"].map((label) => (
                      <button
                        type="button"
                        key={label}
                        aria-pressed={fieldStyle === label}
                        onClick={() => setFieldStyle(label)}
                        style={{
                          flex: 1,
                          height: 38,
                          borderRadius: 9,
                          border: `1px solid ${fieldStyle === label ? palette.selected : palette.border}`,
                          background: fieldStyle === label ? palette.selected : "transparent",
                          color: fieldStyle === label ? palette.selectedText : palette.foreground,
                          fontSize: 13,
                          fontWeight: 600,
                          fontFamily: "inherit",
                          cursor: "pointer",
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </section>
    </main>
  );
}

export default DividerBreak;
