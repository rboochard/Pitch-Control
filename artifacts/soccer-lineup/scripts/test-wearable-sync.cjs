const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const sourcePath = path.join(__dirname, "..", "data", "wearableSync.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const loaded = { exports: {} };
new Function("exports", "require", "module", outputText)(
  loaded.exports,
  require,
  loaded,
);
const {
  parseWearableEvent,
  persistBeforeAcknowledgingWearEvent,
} = loaded.exports;

const shot = parseWearableEvent({
  id: "wear-event-1",
  matchId: "match-1",
  kind: "shot",
  side: "us",
  recordedAt: "2026-10-18T12:00:00.000Z",
  minute: 17,
  actorPlayerId: "player-1",
  assisterPlayerId: "player-2",
  assistType: "corner",
  outcome: "saved",
  saveType: "kick-save",
  saveStances: ["diving"],
});
assert.equal(shot.kind, "shot");
assert.equal(shot.minute, 17);
assert.equal(shot.assistType, "corner");
assert.equal(shot.assisterPlayerId, "player-2");
assert.equal(shot.saveType, "kick-save");
assert.deepEqual(shot.saveStances, ["diving"]);

assert.equal(
  parseWearableEvent({
    id: "missing-side",
    matchId: "match-1",
    kind: "shot",
    recordedAt: "2026-10-18T12:00:00.000Z",
    outcome: "off-target",
  }),
  null,
);
assert.equal(
  parseWearableEvent({
    id: "bad-date",
    matchId: "match-1",
    kind: "goal",
    side: "us",
    recordedAt: "not-a-date",
  }),
  null,
);
assert.equal(
  parseWearableEvent({
    id: "bad-card",
    matchId: "match-1",
    kind: "card",
    side: "them",
    recordedAt: "2026-10-18T12:00:00.000Z",
    card: "blue",
  }),
  null,
);

const pause = parseWearableEvent({
  id: "pause-1",
  matchId: "match-1",
  kind: "clock",
  recordedAt: "2026-10-18T12:00:00.000Z",
  clockAction: "pause",
  clockReason: "goal",
});
assert.equal(pause.side, null);
assert.equal(pause.clockAction, "pause");

const matchSelection = parseWearableEvent({
  id: "match-selection-1",
  matchId: "match-2",
  kind: "match-selection",
  recordedAt: "2026-10-18T12:00:00.000Z",
});
assert.equal(matchSelection.matchId, "match-2");
assert.equal(matchSelection.side, null);
assert.equal(pause.clockReason, "goal");

console.log("PASS: watch events validate timestamps, event options, clock commands, and match selection.");

const layoutSourcePath = path.join(__dirname, "..", "data", "wearableLayout.ts");
const layoutSource = fs.readFileSync(layoutSourcePath, "utf8");
const { outputText: layoutOutput } = ts.transpileModule(layoutSource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const layoutModule = { exports: {} };
new Function("exports", "require", "module", layoutOutput)(
  layoutModule.exports,
  require,
  layoutModule,
);
const { normalizeWearableLayout, getWatchButtonStyle } = layoutModule.exports;
const layout = normalizeWearableLayout({
  sectionOrder: ["clock", "clock", "unknown", "match"],
  hiddenSections: ["sync-status", "match", "button-mapping"],
  actionOrder: {
    us: ["shot", "shot", "invalid"],
    them: ["tackle"],
  },
  buttonStyles: {
    us_goal: { shape: "pill", size: "large" },
    them_shot: { shape: "unexpected", size: "compact" },
    match_picker: { shape: "square", size: "compact" },
  },
});
assert.equal(layout.screenMode, "round");
assert.deepEqual(layout.sectionOrder.slice(0, 2), ["clock", "match"]);
assert.deepEqual(layout.hiddenSections, ["sync-status", "button-mapping"]);
assert.deepEqual(layout.actionOrder.us, ["shot", "goal", "save", "tackle", "card"]);
assert.deepEqual(layout.actionOrder.them, ["tackle", "goal", "shot", "save", "card"]);
assert.deepEqual(getWatchButtonStyle(layout, "us_goal"), { shape: "pill", size: "large" });
assert.deepEqual(getWatchButtonStyle(layout, "them_shot"), { shape: "rounded", size: "compact" });
assert.deepEqual(getWatchButtonStyle(layout, "match_picker"), { shape: "square", size: "compact" });
assert.equal(normalizeWearableLayout({ screenMode: "scroll" }).screenMode, "scroll");
assert.match(
  fs.readFileSync(path.join(__dirname, "..", "store", "SquadContext.tsx"), "utf8"),
  /wearableLayout:\s*data\.wearableLayout/,
);
assert.match(
  fs.readFileSync(path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchEventQueue.kt"), "utf8"),
  /parseLayout\(root\.optJSONObject\("wearableLayout"\)\)/,
);
assert.match(
  fs.readFileSync(path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchActivity.kt"), "utf8"),
  /renderRoundFace\(layout\)/,
);
console.log("PASS: round and scroll watch layouts normalize, persist, and reach the Wear OS screen.");

for (const moduleName of ["app", "wear"]) {
  const manifest = fs.readFileSync(
    path.join(__dirname, "..", "android", moduleName, "src", "main", "AndroidManifest.xml"),
    "utf8",
  );
  const serviceName = moduleName === "app" ? "WearableInboxService" : "WatchDataLayerService";
  const service = manifest.match(
    new RegExp(`<service\\b[^>]*android:name="\\.${serviceName}"[\\s\\S]*?</service>`),
  )?.[0];
  assert.ok(service, `${moduleName}: wearable listener service must remain registered`);
  assert.ok(!manifest.includes("wearable.BIND_LISTENER"), `${moduleName}: deprecated listener blocks release lint`);
  assert.ok(service.includes('android:name="com.google.android.gms.wearable.DATA_CHANGED"'));
  assert.ok(service.includes('android:scheme="wear"'));
  assert.ok(service.includes('android:host="*"'));
  assert.ok(service.includes('android:pathPrefix="/pitch-control/"'));
}
console.log("PASS: phone and watch manifests use scoped data listeners, including context and event acknowledgements.");

async function verifyPersistBeforeAcknowledgement() {
  const order = [];
  await persistBeforeAcknowledgingWearEvent(
    async () => { order.push("persist"); },
    async () => { order.push("acknowledge"); },
  );
  assert.deepEqual(order, ["persist", "acknowledge"]);

  let acknowledgedAfterFailure = false;
  await assert.rejects(
    persistBeforeAcknowledgingWearEvent(
      async () => { throw new Error("storage unavailable"); },
      async () => { acknowledgedAfterFailure = true; },
    ),
    /storage unavailable/,
  );
  assert.equal(
    acknowledgedAfterFailure,
    false,
    "phone must retain the watch copy if local persistence fails",
  );
  console.log("PASS: the watch event is acknowledged only after phone persistence succeeds.");
}

verifyPersistBeforeAcknowledgement().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
