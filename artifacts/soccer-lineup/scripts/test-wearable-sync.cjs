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
  parseWearableInboxPayload,
  applyWearableEventOnce,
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

const nativeInbox = parseWearableInboxPayload(JSON.stringify([JSON.stringify(shot)]));
assert.equal(nativeInbox.events.length, 1);
assert.equal(nativeInbox.events[0].id, shot.id);
assert.deepEqual(nativeInbox.issues, []);
assert.equal(parseWearableEvent({
  ...shot,
  id: '../outside',
}), null, 'watch event ids cannot escape their event key namespace');
const oversizedInbox = parseWearableInboxPayload(' '.repeat(4 * 1024 * 1024 + 1));
assert.equal(oversizedInbox.events.length, 0);
assert.match(oversizedInbox.issues[0].reason, /safe size limit/);
const tooManyEvents = parseWearableInboxPayload(JSON.stringify(Array(1001).fill(JSON.stringify(shot))));
assert.equal(tooManyEvents.events.length, 0);
assert.match(tooManyEvents.issues[0].reason, /too many items/);
const oversizedEvent = parseWearableInboxPayload(JSON.stringify([' '.repeat(16 * 1024 + 1)]));
assert.equal(oversizedEvent.events.length, 0);
assert.match(oversizedEvent.issues[0].reason, /too large/);
const malformedNativeInbox = parseWearableInboxPayload(JSON.stringify([
  JSON.stringify({
    id: "malformed-watch-event",
    matchId: "match-1",
    kind: "shot",
    side: "us",
    recordedAt: "not-a-date",
  }),
]));
assert.equal(malformedNativeInbox.events.length, 0);
assert.equal(malformedNativeInbox.issues[0].eventId, "malformed-watch-event");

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

const keyPass = parseWearableEvent({
  id: "key-pass-1",
  matchId: "match-1",
  kind: "good-pass",
  side: "us",
  recordedAt: "2026-10-18T12:00:00.000Z",
  fromPlayerId: "player-1",
  toPlayerId: "player-2",
});
assert.equal(keyPass.fromPlayerId, "player-1");
assert.equal(keyPass.toPlayerId, "player-2");
assert.equal(parseWearableEvent({
  id: "same-pass-player",
  matchId: "match-1",
  kind: "good-pass",
  side: "us",
  recordedAt: "2026-10-18T12:00:00.000Z",
  fromPlayerId: "player-1",
  toPlayerId: "player-1",
}), null);

const foul = parseWearableEvent({
  id: "foul-1",
  matchId: "match-1",
  kind: "foul",
  side: "us",
  recordedAt: "2026-10-18T12:00:00.000Z",
  actorPlayerId: "player-1",
  infractionType: "push-charge",
  card: "yellow",
  cardRecipientType: "coach",
});
assert.equal(foul.infractionType, "push-charge");
assert.equal(foul.cardRecipientType, "coach");
assert.equal(parseWearableEvent({
  id: "invalid-foul-card",
  matchId: "match-1",
  kind: "foul",
  side: "us",
  recordedAt: "2026-10-18T12:00:00.000Z",
  infractionType: "push-charge",
  card: "red",
}), null);

const opponentInterception = parseWearableEvent({
  id: "interception-1",
  matchId: "match-1",
  kind: "interception",
  side: "them",
  recordedAt: "2026-10-18T12:00:00.000Z",
  turnoverLostPlayerId: "player-2",
});
assert.equal(opponentInterception.turnoverLostPlayerId, "player-2");
assert.equal(parseWearableEvent({
  id: "interception-no-turnover",
  matchId: "match-1",
  kind: "interception",
  side: "them",
  recordedAt: "2026-10-18T12:00:00.000Z",
}), null);

const substitution = parseWearableEvent({
  id: "sub-1",
  matchId: "match-1",
  kind: "substitution",
  recordedAt: "2026-10-18T12:00:00.000Z",
  playerOffId: "player-1",
  playerOnId: "player-2",
});
assert.equal(substitution.side, null);
assert.equal(substitution.playerOffId, "player-1");

console.log("PASS: match, clock, key-pass, foul/card, interception turnover, and substitution events validate.");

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
assert.deepEqual(layout.actionOrder.us, ["shot", "goal", "save", "tackle"]);
assert.deepEqual(layout.actionOrder.them, ["tackle", "goal", "shot", "save"]);
assert.ok(!layout.actionOrder.us.includes("card"));
assert.ok(!layout.actionOrder.them.includes("card"));
assert.deepEqual(getWatchButtonStyle(layout, "us_goal"), { shape: "pill", size: "large" });
assert.deepEqual(getWatchButtonStyle(layout, "them_shot"), { shape: "rounded", size: "compact" });
assert.deepEqual(getWatchButtonStyle(layout, "match_picker"), { shape: "square", size: "compact" });
assert.equal(normalizeWearableLayout({ screenMode: "scroll" }).screenMode, "scroll");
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
  const appliedIds = new Set();
  let persistCount = 0;
  let receiptCount = 0;
  let ackCount = 0;
  const applyAndAck = () => applyWearableEventOnce(
    "clock-event-1",
    appliedIds,
    async () => { persistCount += 1; },
    async () => { receiptCount += 1; },
    async () => { ackCount += 1; },
  );
  await applyAndAck();
  await applyAndAck();
  assert.equal(persistCount, 1, "an unacknowledged event must not be applied twice");
  assert.equal(receiptCount, 1, "the durable receipt is written once");
  assert.equal(ackCount, 2, "the phone should retry the watch acknowledgement");
  console.log("PASS: the watch event is acknowledged only after phone persistence succeeds.");
  console.log("PASS: unacknowledged events are not re-applied while acknowledgement retries.");
}

const { runWatchSyncBehaviorChecks } = require("./wearable-sync-behavior.cjs");

runWatchSyncBehaviorChecks()
  .then(() => verifyPersistBeforeAcknowledgement())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
