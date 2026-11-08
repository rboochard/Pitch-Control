import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const treatment: Treatment = {
  name: "Accent Only When Selected",
  collapsedFill: "var(--pc-background)",
  expandedFill: "var(--pc-background)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
  accent: "var(--pc-primary)",
  accentWhenExpanded: true,
};

export function AccentSelectedOnly() {
  return <PlayerDetailsPreview treatment={treatment} />;
}
