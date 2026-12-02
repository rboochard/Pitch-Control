import React from "react";
import { RosterExpandedPlayerPreview, type RosterSurfaceTreatment } from "./_shared";

const treatment: RosterSurfaceTreatment = {
  page: "#111b15",
  panel: "#17231b",
  panelBorder: "#314238",
  playerCard: "#1b2a20",
  playerBorder: "#34483a",
  selectedOutline: "#6d8d73",
  identity: "#1b2a20",
  section: "transparent",
  sectionBorder: "#34483a",
  sectionTitle: "#e4ece3",
  ratingTile: "transparent",
  ratingTileBorder: "#2e4034",
  ratingLabel: "#b5c2b7",
  valueText: "#eaf1e8",
  values: ["#c28d18", "#a3a61c", "#75ad6c"],
  fact: "transparent",
  factBorder: "#2e4034",
  ratingSectionRule: "#4b6551",
};

export function FlatDividers() {
  return (
    <RosterExpandedPlayerPreview
      treatment={treatment}
      label="Flat grouping"
      note="Thin inset rules replace nested fills; the rating badges carry the color and make the numbers easy to scan."
    />
  );
}
