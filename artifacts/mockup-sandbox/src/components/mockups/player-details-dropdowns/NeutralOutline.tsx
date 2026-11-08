import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const neutralOutline: Treatment = {
  name: "Neutral Outline",
  collapsedFill: "var(--pc-card)",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function NeutralOutline() {
  return <PlayerDetailsPreview treatment={neutralOutline} />;
}
