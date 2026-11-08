import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const darkerMedium: Treatment = {
  name: "Darker shade · medium",
  collapsedFill: "#141f18",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function BackgroundDarkerMedium() {
  return <PlayerDetailsPreview treatment={darkerMedium} />;
}
