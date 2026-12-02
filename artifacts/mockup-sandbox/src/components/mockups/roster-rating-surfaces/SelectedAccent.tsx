import React from "react";
import { RosterExpandedPlayerPreview, type RosterSurfaceTreatment } from "./_shared";

const selectedAccentTreatment: RosterSurfaceTreatment = {
  page: "#111b15",
  panel: "#18251d",
  panelBorder: "#334539",
  playerCard: "#1b2a20",
  playerBorder: "#34483a",
  selectedOutline: "#526b57",
  identity: "#1b2a20",
  section: "#202e24",
  sectionBorder: "#35483a",
  sectionTitle: "#e5eee5",
  ratingTile: "#18251d",
  ratingTileBorder: "#35483a",
  ratingLabel: "#b4c2b5",
  valueText: "#e4ece2",
  values: ["#c28d18", "#a3a61c", "#75ad6c"],
  fact: "#18251d",
  factBorder: "#35483a",
  accentBar: "#81c997",
  ratingSectionRule: "#35483a",
};

export function SelectedAccent() {
  return (
    <RosterExpandedPlayerPreview
      treatment={selectedAccentTreatment}
      label="Selected-player accent"
      note="Neutral forest surfaces keep the roster details quiet; a slim primary-green rail marks Ace as the focused player."
    />
  );
}
