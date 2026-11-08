import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const neutralRecessed: Treatment = {
  name: "Neutral Recessed",
  collapsedFill: "var(--pc-background)",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function NeutralRecessed() {
  return <PlayerDetailsPreview treatment={neutralRecessed} />;
}
