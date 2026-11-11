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

type SectionKey = "labels" | "shape" | "field";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      style={{
        flex: "none",
        transform: open ? "rotate(180deg)" : "rotate(0deg)",
        transition: "transform 160ms ease",
      }}
    >
      <path
        d="m4 6 4 4 4-4"
        stroke={palette.muted}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Disclosure({
  title,
  summary,
  open,
  onClick,
}: {
  title: string;
  summary: string;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      style={{
        width: "100%",
        minHeight: 44,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 12px",
        color: palette.foreground,
        background: open ? "#314f3a" : palette.secondary,
        border: `1px solid ${open ? palette.selected : palette.border}`,
        borderRadius: 10,
        textAlign: "left",
        cursor: "pointer",
        font: "inherit",
      }}
    >
      <span style={{ fontSize: 15, lineHeight: "20px", fontWeight: 650 }}>{title}</span>
      <span
        style={{
          minWidth: 0,
          flex: 1,
          overflow: "hidden",
          color: palette.muted,
          fontSize: 12,
          lineHeight: "17px",
          fontWeight: 550,
          textAlign: "right",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {summary}
      </span>
      <Chevron open={open} />
    </button>
  );
}

export function QuietTint() {
  const [activeMenu, setActiveMenu] = useState("Display");
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    labels: true,
    shape: false,
    field: false,
  });
  const [selectedLabels, setSelectedLabels] = useState(["First name"]);
  const [playerShape, setPlayerShape] = useState("Jersey");
  const [fieldStyle, setFieldStyle] = useState("Grass");

  const toggleSection = (section: SectionKey) => {
    setOpenSections((current) => ({ ...current, [section]: !current[section] }));
  };

  const toggleLabel = (label: string) => {
    setSelectedLabels((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  const choice = (label: string) => {
    const selected = selectedLabels.includes(label);
    return (
      <button
        key={label}
        type="button"
        aria-pressed={selected}
        onClick={() => toggleLabel(label)}
        style={{
          minWidth: 0,
          minHeight: 38,
          flex: "1 1 0",
          padding: "6px 4px",
          borderRadius: 9,
          border: `${selected ? 1 : 1.5}px solid ${selected ? palette.selected : palette.border}`,
          background: selected ? palette.selected : palette.background,
          color: selected ? palette.selectedText : palette.foreground,
          fontFamily: "inherit",
          fontSize: 13,
          lineHeight: "17px",
          fontWeight: 600,
          whiteSpace: "nowrap",
          cursor: "pointer",
        }}
      >
        {label}
      </button>
    );
  };

  const singleChoice = (
    label: string,
    selected: string,
    onSelect: (value: string) => void,
  ) => (
    <button
      key={label}
      type="button"
      aria-pressed={selected === label}
      onClick={() => onSelect(label)}
      style={{
        minWidth: 0,
        minHeight: 38,
        flex: "1 1 0",
        padding: "6px 4px",
        borderRadius: 9,
          border: `${selected === label ? 1 : 1.5}px solid ${selected === label ? palette.selected : palette.border}`,
        background: selected === label ? palette.selected : palette.background,
        color: selected === label ? palette.selectedText : palette.foreground,
        fontFamily: "inherit",
        fontSize: 13,
        lineHeight: "17px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );

  const sectionHeader = (
    key: SectionKey,
    title: string,
    summary: string,
  ) => (
    <Disclosure
      title={title}
      summary={summary}
      open={openSections[key]}
      onClick={() => toggleSection(key)}
    />
  );

  return (
    <main
      style={{
        minHeight: "100dvh",
        width: "100%",
        boxSizing: "border-box",
        padding: "28px 16px 36px",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        background: palette.background,
        color: palette.foreground,
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <section
        aria-label="Pitch Control lineup controls"
        style={{
          width: "100%",
          maxWidth: 390,
          padding: 12,
          boxSizing: "border-box",
          border: `1px solid ${palette.border}`,
          borderRadius: 15,
          background: palette.card,
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.16)",
        }}
      >
        <nav
          aria-label="Lineup controls"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 6,
          }}
        >
          {["Formation", "Adjust", "Display"].map((item) => {
            const active = activeMenu === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveMenu(item)}
                style={{
                  minHeight: 42,
                  padding: "0 8px",
                  borderRadius: 10,
                  border: `1px solid ${active ? palette.selected : palette.border}`,
                  background: active ? palette.secondary : palette.card,
                  color: palette.foreground,
                  fontFamily: "inherit",
                  fontSize: 14,
                  fontWeight: 650,
                  cursor: "pointer",
                }}
              >
                {item}
              </button>
            );
          })}
        </nav>

        <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
          {sectionHeader("labels", "Labels", selectedLabels.join(" · ") || "Off")}
          {openSections.labels && (
            <div
              aria-label="Label choices"
              style={{
                display: "flex",
                gap: 6,
                padding: "5px 3px 7px",
                borderRadius: 10,
                background: "rgba(38, 55, 43, 0.36)",
              }}
            >
              {["First name", "Last name", "Number", "Position"].map(choice)}
            </div>
          )}

          {sectionHeader("shape", "Player shape", "Jersey")}
          {openSections.shape && (
            <div
              style={{
                display: "flex",
                gap: 6,
                padding: "5px 3px 7px",
                borderRadius: 10,
                background: "rgba(38, 55, 43, 0.36)",
              }}
            >
              {["Jersey", "Circle"].map((item) =>
                singleChoice(item, playerShape, setPlayerShape),
              )}
            </div>
          )}

          {sectionHeader("field", "Field", "Grass")}
          {openSections.field && (
            <div
              style={{
                display: "flex",
                gap: 6,
                padding: "5px 3px 7px",
                borderRadius: 10,
                background: "rgba(38, 55, 43, 0.36)",
              }}
            >
              {["Theme", "Grass"].map((item) =>
                singleChoice(item, fieldStyle, setFieldStyle),
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default QuietTint;
