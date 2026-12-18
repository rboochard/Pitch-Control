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
assert.match(
  fs.readFileSync(path.join(__dirname, "..", "store", "SquadContext.tsx"), "utf8"),
  /wearableLayout:\s*data\.wearableLayout/,
);
assert.match(
  fs.readFileSync(path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchEventQueue.kt"), "utf8"),
  /parseLayout\(root\.optJSONObject\("wearableLayout"\)\)/,
);
const watchQueue = fs.readFileSync(
  path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchEventQueue.kt"),
  "utf8",
);
const watchActivity = fs.readFileSync(
  path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchActivity.kt"),
  "utf8",
);
assert.match(
  watchActivity,
  /child\.textSize = roundActionTextSize\(actionStyle\)/,
  "round-face buttons must use the configured per-button size",
);
assert.match(
  watchActivity,
  /InsetDrawable\(buttonFill, 0, verticalInset, 0, verticalInset\)/,
  "round-face button size must affect its visible background without shrinking the row hit target",
);
assert.doesNotMatch(
  watchActivity,
  /child\.textSize = 10f/,
  "a fixed round-face text size must not override the selected layout size",
);
const wearEditorSource = fs.readFileSync(
  path.join(__dirname, "..", "components", "WearLayoutEditor.tsx"),
  "utf8",
);
assert.match(wearEditorSource, /styles\.roundTeamSelectors/);
assert.match(wearEditorSource, /heightRatio = style\.size === 'compact'/);
const phoneContextSource = fs.readFileSync(
  path.join(__dirname, "..", "store", "SquadContext.tsx"),
  "utf8",
);
assert.match(
  watchQueue,
  /matches\.firstOrNull \{ it\.id == phoneSelection \}\s*\?: matches\.firstOrNull \{ it\.id == savedSelection \}/,
  "the watch must follow the phone's active match when fresh context arrives",
);
assert.match(phoneContextSource, /goalEventIds:\s*\[/);
assert.match(watchQueue, /filterNot \{ it in publishedIds \}/);
assert.match(watchQueue, /addOnSuccessListener/);
assert.match(watchQueue, /applyPendingGoalOverlays\(syncedMatches\.ifEmpty/);
assert.match(watchQueue, /OPTIMISTIC_GOAL_IDS_KEY/);
const watchListener = fs.readFileSync(
  path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchDataLayerService.kt"),
  "utf8",
);
assert.match(watchListener, /eventId !in optimisticGoalIds/);
assert.match(watchListener, /publishedIds\.remove\(eventId\)/);
assert.match(
  fs.readFileSync(path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchActivity.kt"), "utf8"),
  /renderRoundFace\(layout\)/,
);
assert.match(
  watchActivity,
  /System\.currentTimeMillis\(\)\s*-\s*Instant\.parse\(it\)\.toEpochMilli\(\)/,
  "watch clock uses the same millisecond-precision start-time calculation as the phone",
);
assert.match(
  watchActivity,
  /handler\.postDelayed\(this,\s*nextClockRefreshDelayMillis\(\)\)/,
  "watch display refreshes on the next elapsed-second boundary",
);
const phoneMatchScreen = fs.readFileSync(
  path.join(__dirname, "..", "app", "(tabs)", "gameday.tsx"),
  "utf8",
) + fs.readFileSync(
  path.join(__dirname, "..", "components", "gameday", "WatchSyncPanels.tsx"),
  "utf8",
);
const watchScreen = fs.readFileSync(
  path.join(__dirname, "..", "android", "wear", "src", "main", "java", "com", "pitchcontrol", "app", "WatchActivity.kt"),
  "utf8",
);
const squadContext = fs.readFileSync(
  path.join(__dirname, "..", "store", "SquadContext.tsx"),
  "utf8",
);
const phoneBridge = fs.readFileSync(
  path.join(__dirname, "..", "android", "app", "src", "main", "java", "com", "pitchcontrol", "app", "PitchControlWearBridge.kt"),
  "utf8",
);
const phoneBridgeClass = phoneBridge.match(
  /class PitchControlWearBridge[\s\S]*?(?=\nclass PitchControlWearPackage)/,
)?.[0];
assert.ok(phoneBridgeClass, "wear bridge class must remain present");
assert.match(phoneBridgeClass, /companion object[\s\S]*const val ACTION_INBOX_CHANGED/);
assert.match(phoneBridgeClass, /companion object[\s\S]*const val EVENT_INBOX_CHANGED/);
assert.doesNotMatch(phoneMatchScreen, /\['card',\s*'Card'/);
assert.doesNotMatch(watchScreen, /"event:card"\s+to/);
assert.match(watchScreen, /"↔ Sub"/);
assert.match(watchScreen, /"KEY PASS" to "good-pass"/);
assert.doesNotMatch(watchScreen, /ArcMatchNameView|roundOpponentArc/);
assert.match(watchScreen, /match\.time\.takeIf\(String::isNotBlank\)/);
assert.match(watchScreen, /"\$number\$\{match\.opponentName\}\\n\$details"/);
assert.match(squadContext, /parseWearableInboxPayload\(raw\)/);
assert.match(squadContext, /applyWearableEventOnce\(/);
assert.match(squadContext, /WEARABLE_AUTO_IMPORT_PAUSED_KEY/);
assert.match(squadContext, /wearableSyncPaused\s*\|\|/);
assert.doesNotMatch(squadContext, /setInterval\(/, "watch polling must not run on a fixed interval");
assert.match(squadContext, /wearablePendingPollRef/, "watch polling must track pending watch work");
assert.match(squadContext, /wearablePollRef\.current\(\)/, "watch review actions must request a poll");
assert.match(squadContext, /addListener\('wearableInboxChanged'/, "watch inbox changes must trigger a poll");
assert.match(squadContext, /new NativeEventEmitter\(NativeModules\.PitchControlWearBridge\)/);
assert.match(squadContext, /AppState\.currentState !== 'active'/);
assert.match(squadContext, /dataRef\.current\.matches\.find/);
assert.match(squadContext, /if \(cancelled \|\| wearableSyncPaused\) break/);
assert.match(phoneMatchScreen, /gameday-watch-sync-issues/);
assert.match(phoneBridge, /DataClient\.FILTER_LITERAL/);
assert.match(phoneBridge, /deletedCount == 0 && wasTrackedLocally/);
assert.match(phoneBridge, /RECEIVER_NOT_EXPORTED/);
assert.match(phoneBridge, /MAX_PENDING_BYTES/);
assert.match(watchScreen, /registerOnSharedPreferenceChangeListener\(contextPreferenceListener\)/);
assert.match(watchScreen, /refreshCachedClock\(\)\s*$/m);
assert.match(watchScreen, /roundUsActionLabelView = label\("US ▾"/);
assert.match(watchScreen, /setOnClickListener \{ showMatchPicker\(\) \}/);
assert.match(watchScreen, /contentWidth \* 0\.55f/);
assert.match(watchScreen, /contentWidth \* -7 \/ 100/);
assert.match(watchScreen, /roundFaceDiameterDp\(\) \* 14 \/ 100/);
assert.match(watchScreen, /roundFaceDiameterDp\(\) \* 8 \/ 100/);
assert.match(watchScreen, /roundFrameParams\(\s*38,\s*31,\s*roundFaceDiameterDp\(\) \* -2 \/ 100,\s*dp\(roundFaceDiameterDp\(\) \* 15 \/ 100\)/);
assert.match(watchScreen, /private fun chooseSide\(/);
assert.match(watchScreen, /choices\.addView\([\s\S]*LinearLayout\.LayoutParams\(0, LinearLayout\.LayoutParams\.MATCH_PARENT, 1f\)/);
assert.match(watchScreen, /val columns = if \(compactChoices && items\.size > 1\) 2 else 1/);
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

verifyPersistBeforeAcknowledgement().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
