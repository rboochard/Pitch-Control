import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const strongBackground: Treatment = {
  name: "Stronger background shade",
  collapsedFill: "#304137",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function BackgroundStrong() {
  return <PlayerDetailsPreview treatment={strongBackground} />;
}
