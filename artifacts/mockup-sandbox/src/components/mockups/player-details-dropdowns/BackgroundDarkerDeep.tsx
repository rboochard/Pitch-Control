import React from "react";
import { PlayerDetailsPreview, Treatment } from "./_shared";

const darkerDeep: Treatment = {
  name: "Darker shade · deep",
  collapsedFill: "#0d1711",
  expandedFill: "var(--pc-primary-soft)",
  border: "var(--pc-border)",
  expandedBorder: "var(--pc-primary)",
};

export function BackgroundDarkerDeep() {
  return <PlayerDetailsPreview treatment={darkerDeep} />;
}
