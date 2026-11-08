import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const darkerSubtle: Treatment = {
  name: "Darker shade · subtle",
  collapsedFill: "#17231b",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function BackgroundDarkerSubtle() {
  return <PlayerDetailsPreview treatment={darkerSubtle} />;
}
