import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const balancedBackground: Treatment = {
  name: "Balanced background shade",
  collapsedFill: "#26372b",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function BackgroundBalanced() {
  return <PlayerDetailsPreview treatment={balancedBackground} />;
}
