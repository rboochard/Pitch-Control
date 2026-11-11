import React, { useState } from "react";

const C = {
  bg: "#111b15",
  card: "#1b2a20",
  secondary: "#26372b",
  border: "#394b3d",
  fg: "#f0f4ed",
  muted: "#a2b1a5",
  green: "#81c997",
  greenText: "#102117",
};

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d={open ? "m4 10 4-4 4 4" : "m4 6 4 4 4-4"} stroke={C.muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function InlineReveal() {
  const [menu, setMenu] = useState<"Formation" | "Adjust" | "Display">("Display");
  const [expanded, setExpanded] = useState({ Labels: true, "Player shape": false, Field: false });
  const [selected, setSelected] = useState(["First name"]);

  const choices = ["First name", "Last name", "Number", "Position"];
  const toggleChoice = (choice: string) =>
    setSelected((current) => current.includes(choice) ? current.filter((item) => item !== choice) : [...current, choice]);

  return (
    <main style={{
      minHeight: "100dvh", width: "100%", boxSizing: "border-box", background: C.bg, color: C.fg,
      display: "flex", justifyContent: "center", padding: "26px 16px", fontFamily: "ui-sans-serif, system-ui, sans-serif",
    }}>
      <div style={{ width: "100%", maxWidth: 390 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 7, padding: 6, border: `1px solid ${C.border}`, borderRadius: 15, background: C.card }}>
          {(["Formation", "Adjust", "Display"] as const).map((item) => {
            const active = menu === item;
            return <button key={item} onClick={() => setMenu(active ? "" as never : item)} aria-expanded={active}
              style={{
                minHeight: 42, border: `1px solid ${active ? C.green : C.border}`, borderRadius: 10,
                background: active ? C.secondary : "transparent", color: C.fg,
                fontSize: 14, fontWeight: 650, cursor: "pointer", transition: "transform 150ms ease, opacity 150ms ease",
              }}>{item}<span style={{ marginLeft: 7, color: C.muted, fontSize: 12 }}>{active ? "⌃" : "⌄"}</span></button>;
          })}
        </div>

        {menu === "Display" && <section aria-label="Display settings" style={{
          marginTop: 14, padding: "9px 12px", border: `1px solid ${C.border}`, borderRadius: 15, background: C.card,
          boxShadow: "0 12px 28px rgba(0,0,0,.18)",
        }}>
          {(["Labels", "Player shape", "Field"] as const).map((name, index) => {
            const open = expanded[name];
            const summary = name === "Labels" ? "First name" : name === "Player shape" ? "Jersey" : "Grass";
            return <div key={name} style={{ borderTop: index === 0 ? `1px solid ${C.border}` : `1px solid ${C.border}` }}>
              <button onClick={() => setExpanded((s) => ({ ...s, [name]: !s[name] }))} aria-expanded={open}
                style={{
                  width: "100%", minHeight: 44, padding: "0 12px", display: "flex", alignItems: "center", gap: 8,
                  border: `1px solid ${open ? C.green : C.border}`, borderRadius: 10,
                  background: open ? "#314f3a" : C.secondary, color: C.fg, textAlign: "left", cursor: "pointer",
                }}>
                <span style={{ fontSize: 15, fontWeight: 650 }}>{name}</span>
                <span style={{ flex: 1, minWidth: 0, textAlign: "right", color: C.muted, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{summary}</span>
                <Chevron open={open} />
              </button>
              {open && name === "Labels" && <div style={{ padding: "8px 0 12px", marginLeft: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
                  {choices.map((choice) => {
                    const active = selected.includes(choice);
                    return <button key={choice} onClick={() => toggleChoice(choice)} aria-pressed={active}
                      style={{
                        minWidth: 0, height: 37, padding: "0 4px", borderRadius: 9,
                        border: `${active ? 1 : 1.5}px solid ${active ? C.green : C.border}`,
                        background: active ? C.green : C.bg, color: active ? C.greenText : C.fg,
                        fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", cursor: "pointer",
                      }}>{choice}</button>;
                  })}
                </div>
              </div>}
              {open && name !== "Labels" && <div style={{ padding: "8px 0 12px", marginLeft: 12, display: "flex", gap: 6 }}>
                {(name === "Player shape" ? ["Jersey", "Circle"] : ["Theme", "Grass"]).map((choice) => {
                  const active = choice === (name === "Player shape" ? "Circle" : "Theme");
                  return <button key={choice} onClick={() => {}} aria-pressed={active} style={{
                    minWidth: 96, height: 37, borderRadius: 9, border: `1px solid ${active ? C.green : C.border}`,
                    background: active ? C.green : C.bg, color: active ? C.greenText : C.fg, fontSize: 13, fontWeight: 600,
                  }}>{choice}</button>;
                })}
              </div>}
            </div>;
          })}
        </section>}
      </div>
    </main>
  );
}

export default InlineReveal;
