import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

export function DarkRecessed() {
  const treatment: Treatment = {
    name: "Dark Recessed",
    collapsedFill: "var(--pc-background)",
    expandedFill: "var(--pc-background)",
    border: "var(--pc-border)",
    expandedBorder: "var(--pc-primary)",
  };

  return <PlayerDetailsPreview treatment={treatment} />;
}
