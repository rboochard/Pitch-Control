import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const softBackground: Treatment = {
  name: "Soft background shade",
  collapsedFill: "#202c24",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function BackgroundSoft() {
  return <PlayerDetailsPreview treatment={softBackground} />;
}
