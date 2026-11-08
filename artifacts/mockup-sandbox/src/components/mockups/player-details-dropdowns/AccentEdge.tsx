import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

export function AccentEdge() {
  const treatment: Treatment = {
    name: "Primary Accent Edge",
    collapsedFill: "var(--pc-card)",
    expandedFill: "var(--pc-card)",
    border: "var(--pc-border)",
    expandedBorder: "var(--pc-primary)",
    accent: "var(--pc-primary)",
  };

  return <PlayerDetailsPreview treatment={treatment} />;
}
