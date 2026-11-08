import React from "react";
import { DepthTierPreview, DepthRamp } from "./_DepthTierPreview";

const strong: DepthRamp = {
  label: "Pronounced lightening by level",
  levelOne: "#263a2c",
  levelTwo: "#344c37",
  levelThree: "#435f47",
};

export function DepthTiersStrong() {
  return <DepthTierPreview ramp={strong} />;
}
