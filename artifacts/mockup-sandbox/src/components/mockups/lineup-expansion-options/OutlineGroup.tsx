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

type SectionId = "labels" | "shape" | "field";
type MenuId = "Formation" | "Adjust" | "Display";

function Chevron({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: 7,
        height: 7,
        borderRight: `1.5px solid ${palette.muted}`,
        borderBottom: `1.5px solid ${palette.muted}`,
        transform: open ? "rotate(225deg) translateY(-1px)" : "rotate(45deg) translateY(-1px)",
        transition: "transform 180ms ease",
        display: "inline-block",
        flexShrink: 0,
        margin: open ? "4px 2px 0 0" : "0 2px 4px 0",
      }}
    />
  );
}

export function OutlineGroup() {
  const [activeMenu, setActiveMenu] = useState<MenuId | null>("Display");
  const [expanded, setExpanded] = useState<Record<SectionId, boolean>>({
    labels: true,
    shape: false,
    field: false,
  });
  const [selectedLabels, setSelectedLabels] = useState(["First name"]);
  const [shape, setShape] = useState("Jersey");
  const [field, setField] = useState("Grass");

  const toggleSection = (id: SectionId) =>
    setExpanded((current) => ({ ...current, [id]: !current[id] }));

  const disclosure = (id: SectionId, title: string, summary: string) => (
    <button
      type="button"
      aria-expanded={expanded[id]}
      onClick={() => toggleSection(id)}
      style={{
        width: "100%",
        minHeight: 44,
        padding: "0 12px",
        display: "flex",
        alignItems: "center",
        gap: 8,
        borderRadius: 10,
        border: `1px solid ${expanded[id] ? palette.selected : palette.border}`,
        background: expanded[id] ? "#314f3a" : palette.secondary,
        color: palette.foreground,
        cursor: "pointer",
        textAlign: "left",
        fontFamily: "inherit",
      }}
    >
      <span style={{ fontSize: 14, fontWeight: 650 }}>{title}</span>
      <span style={{ flex: 1, minWidth: 0 }} />
      <span
        style={{
          maxWidth: 155,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: palette.muted,
          fontSize: 12,
          fontWeight: 550,
        }}
      >
        {summary}
      </span>
      <Chevron open={expanded[id]} />
    </button>
  );

  const choice = (label: string, selected: boolean, onClick: () => void, key?: string) => (
    <button
      key={key ?? label}
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      style={{
        flex: "1 1 0",
        minWidth: 0,
        minHeight: 38,
        borderRadius: 9,
        border: `${selected ? 1 : 1.5}px solid ${selected ? palette.selected : palette.border}`,
        background: selected ? palette.selected : "transparent",
        color: selected ? palette.selectedText : palette.foreground,
        fontFamily: "inherit",
        fontSize: 13,
        fontWeight: 600,
        padding: "0 5px",
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );

  const outlinedChoices = (children: React.ReactNode) => (
    <div
      style={{
        margin: "6px 0 7px",
        padding: 7,
        border: `1px solid ${palette.border}`,
        borderRadius: 12,
        background: "transparent",
      }}
    >
      <div style={{ display: "flex", gap: 5, alignItems: "stretch" }}>{children}</div>
    </div>
  );

  const menuNames: MenuId[] = ["Formation", "Adjust", "Display"];

  return (
    <main
      style={{
        minHeight: "100dvh",
        width: "100%",
        boxSizing: "border-box",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "28px 14px",
        background: palette.background,
        color: palette.foreground,
        fontFamily: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
      }}
    >
      <section
        aria-label="Pitch Control lineup display preview"
        style={{
          width: "100%",
          maxWidth: 390,
          padding: 14,
          boxSizing: "border-box",
          border: `1px solid ${palette.border}`,
          borderRadius: 16,
          background: palette.card,
          boxShadow: "0 18px 42px rgba(0,0,0,.23)",
        }}
      >
        <div style={{ display: "flex", gap: 6, marginBottom: 11 }}>
          {menuNames.map((name) => {
            const isOpen = activeMenu === name;
            return (
              <button
                key={name}
                type="button"
                aria-expanded={isOpen}
                onClick={() => setActiveMenu(isOpen ? null : name)}
                style={{
                  minWidth: 0,
                  flex: 1,
                  height: 40,
                  borderRadius: 10,
                  border: `1px solid ${isOpen ? palette.selected : palette.border}`,
                  background: isOpen ? palette.secondary : palette.card,
                  color: palette.foreground,
                  fontFamily: "inherit",
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: "pointer",
                  transition: "background 160ms ease, border-color 160ms ease",
                }}
              >
                {name}
              </button>
            );
          })}
        </div>

        {activeMenu === "Display" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {disclosure("labels", "Labels", "First name")}
            {expanded.labels &&
              outlinedChoices(
                <>
                  {["First name", "Last name", "Number", "Position"].map((label) =>
                    choice(
                      label,
                      selectedLabels.includes(label),
                      () =>
                        setSelectedLabels((current) =>
                          current.includes(label)
                            ? current.filter((item) => item !== label)
                            : [...current, label],
                        ),
                      label,
                    ),
                  )}
                </>,
              )}

            {disclosure("shape", "Player shape", shape)}
            {expanded.shape &&
              outlinedChoices(
                <>
                  {["Jersey", "Circle"].map((option) =>
                    choice(option, shape === option, () => setShape(option), option),
                  )}
                </>,
              )}

            {disclosure("field", "Field", "Grass")}
            {expanded.field &&
              outlinedChoices(
                <>
                  {["Theme", "Grass"].map((option) =>
                    choice(option, field === option, () => setField(option), option),
                  )}
                </>,
              )}
          </div>
        )}
      </section>
    </main>
  );
}

export default OutlineGroup;
