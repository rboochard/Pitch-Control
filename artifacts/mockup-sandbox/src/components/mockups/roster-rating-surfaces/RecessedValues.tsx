import { RosterExpandedPlayerPreview, type RosterSurfaceTreatment } from "./_shared";

const treatment: RosterSurfaceTreatment = {
  page: "#17231b",
  panel: "#202d24",
  panelBorder: "#405347",
  playerCard: "#26362b",
  playerBorder: "#405347",
  selectedOutline: "#6f8b73",
  identity: "#26362b",
  section: "#2c3a30",
  sectionBorder: "#46574a",
  sectionTitle: "#e0e9de",
  ratingTile: "#202b23",
  ratingTileBorder: "#4a5b4d",
  ratingLabel: "#b9c7ba",
  valueText: "#e4ece2",
  values: ["#c28d18", "#a3a61c", "#75ad6c"],
  fact: "#253329",
  factBorder: "#46574a",
  ratingSectionRule: "#425247",
};

export function RecessedValues() {
  return (
    <RosterExpandedPlayerPreview
      treatment={treatment}
      label="Recessed values"
      note="One quiet surface carries the expanded section; fine outlines and darker inset tiles keep each rating distinct without resorting to loud green blocks."
    />
  );
}
