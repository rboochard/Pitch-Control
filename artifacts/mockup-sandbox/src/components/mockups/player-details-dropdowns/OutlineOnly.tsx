import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

export function OutlineOnly() {
  const treatment: Treatment = {
    name: "Outline Only",
    collapsedFill: "var(--pc-card)",
    expandedFill: "var(--pc-card)",
    border: "var(--pc-muted-foreground)",
    expandedBorder: "var(--pc-primary)",
    transparent: true,
  };

  return <PlayerDetailsPreview treatment={treatment} />;
}
