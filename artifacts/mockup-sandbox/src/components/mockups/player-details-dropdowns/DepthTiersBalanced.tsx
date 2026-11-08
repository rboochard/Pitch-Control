import React from "react";
import { DepthTierPreview, DepthRamp } from "./_DepthTierPreview";

const balanced: DepthRamp = {
  label: "Clear lightening by level",
  levelOne: "#223328",
  levelTwo: "#2c4232",
  levelThree: "#38513c",
};

export function DepthTiersBalanced() {
  return <DepthTierPreview ramp={balanced} />;
}
