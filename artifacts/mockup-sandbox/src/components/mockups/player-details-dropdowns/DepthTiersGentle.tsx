import React from "react";
import { DepthTierPreview, DepthRamp } from "./_DepthTierPreview";

const gentle: DepthRamp = {
  label: "Gentle lightening by level",
  levelOne: "#202e24",
  levelTwo: "#26392c",
  levelThree: "#2d4433",
};

export function DepthTiersGentle() {
  return <DepthTierPreview ramp={gentle} />;
}
