const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const projectRoot = path.resolve(__dirname, "..");

function createModuleLoader(mocks) {
  const cache = new Map();
  function resolveFile(request, fromFile) {
    let base;
    if (request.startsWith("@/")) base = path.join(projectRoot, request.slice(2));
    else if (request.startsWith(".")) base = path.resolve(path.dirname(fromFile), request);
    else throw new Error(`Unexpected import: ${request} (from ${path.relative(projectRoot, fromFile)})`);
    const candidates = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, "index.ts"),
      path.join(base, "index.tsx"),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    throw new Error(`Cannot resolve ${request} from ${fromFile}`);
  }
  function loadFile(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const outputText = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText;
    const localRequire = (request) => {
      if (Object.prototype.hasOwnProperty.call(mocks, request)) return mocks[request];
      if (request === "react" || request === "react/jsx-runtime") return require(request);
      return loadFile(resolveFile(request, file));
    };
    new Function("exports", "require", "module", "__filename", "__dirname", outputText)(
      module.exports,
      localRequire,
      module,
      file,
      path.dirname(file),
    );
    return module.exports;
  }
  return loadFile;
}

function loadBehaviorModule(relativePath, mocks = {}) {
  const loadFile = createModuleLoader(mocks);
  return loadFile(path.join(projectRoot, relativePath));
}

function makeReactNativeEnv({ platform = "android", appState = "active", bridge } = {}) {
  const inboxListeners = new Map();
  const appStateListeners = new Set();
  const emitterModules = [];
  class FakeNativeEventEmitter {
    constructor(module) {
      emitterModules.push(module);
    }
    addListener(eventName, listener) {
      inboxListeners.set(eventName, listener);
      return { remove: () => inboxListeners.delete(eventName) };
    }
  }
  const reactNative = {
    Platform: { OS: platform },
    AppState: {
      currentState: appState,
      addEventListener(eventName, listener) {
        if (eventName === "change") appStateListeners.add(listener);
        return { remove: () => appStateListeners.delete(listener) };
      },
    },
    NativeEventEmitter: FakeNativeEventEmitter,
    NativeModules: bridge ? { PitchControlWearBridge: bridge } : {},
  };
  return {
    reactNative,
    emitterModules,
    inboxListeners,
    emitInboxChanged() {
      for (const listener of inboxListeners.values()) listener();
    },
    setAppState(nextState) {
      reactNative.AppState.currentState = nextState;
      for (const listener of appStateListeners) listener(nextState);
    },
  };
}

function makeAsyncStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  const writes = [];
  return {
    store,
    writes,
    async getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async setItem(key, value) {
      store.set(key, value);
      writes.push([key, value]);
    },
  };
}

function makeWatchMatch(overrides = {}) {
  return {
    id: "m1",
    gameNumber: 4,
    opponentName: "Riverside",
    opponentAbbreviation: "RIV",
    teamSide: "home",
    date: "2026-10-26",
    time: "09:30",
    status: "first-half",
    elapsedSeconds: 42,
    clockStartedAt: null,
    clockPauseReason: null,
    periodFormat: "halves",
    opponentRoster: [],
    absentPlayerIds: [],
    goals: [],
    opponentEvents: [],
    actions: [],
    substitutions: [],
    lineupChanges: [],
    startingLineup: [
      { slotId: "gk", playerId: "p1", playerName: "Alex", positionCode: "GK" },
      { slotId: "cm", playerId: "p2", playerName: "Jordan", positionCode: "CM" },
    ],
    ...overrides,
  };
}

function makeWatchPlayer(id, firstName, lastName, nickname = "") {
  return { id, firstName, lastName, nickname };
}

function createWatchHandlers(log) {
  return {
    addGoal: (...args) => { log.push(["addGoal", ...args]); return null; },
    addMatchAction: (...args) => { log.push(["addMatchAction", ...args]); return null; },
    recordOpponentEvent: (...args) => { log.push(["recordOpponentEvent", ...args]); return true; },
    recordSubstitutions: (...args) => { log.push(["recordSubstitutions", ...args]); return null; },
    resumeMatchClock: (...args) => log.push(["resumeMatchClock", ...args]),
    selectMatch: (...args) => log.push(["selectMatch", ...args]),
    stopMatchClock: (...args) => log.push(["stopMatchClock", ...args]),
  };
}

function createSyncHarness({
  env,
  storage,
  data,
  handlers,
  contextJson = '{"context":"one"}',
  paused = false,
  reviewReady = true,
  reviewAccepted = true,
  performance,
}) {
  const issuesHistory = [];
  const reviewItemsHistory = [];
  const reviewRequiredHistory = [];
  const persistSnapshots = [];
  let issues = [];
  let reviewItems = [];
  let reviewRequired = false;
  const refs = {
    wearablePublishedContextRef: { current: "" },
    wearableContextPublishInFlightRef: { current: false },
    wearableContextPublishPendingRef: { current: false },
    wearablePublishContextRef: { current: () => {} },
    wearablePollInFlightRef: { current: false },
    wearablePollRequestedRef: { current: false },
    wearablePollRef: { current: () => {} },
    wearablePendingPollRef: { current: true },
    wearableLastContextRef: { current: "" },
    wearableProcessingIdsRef: { current: new Set() },
    wearableProcessedEventIdsRef: { current: new Set() },
    wearableReviewBacklogIdsRef: { current: new Set() },
    wearableReviewApprovedIdsRef: { current: new Set() },
    wearableActionHandlersRef: { current: handlers },
  };
  const options = {
    ready: true,
    storageBlocked: false,
    dataRef: { current: data },
    wearableContextJson: contextJson,
    wearableSyncPaused: paused,
    wearableSyncReviewReady: reviewReady,
    wearableSyncReviewAccepted: reviewAccepted,
    ...refs,
    persistDataSnapshot: async (snapshot) => { persistSnapshots.push(snapshot); },
    setWearableSyncIssues: (update) => {
      issues = typeof update === "function" ? update(issues) : update;
      issuesHistory.push(JSON.parse(JSON.stringify(issues)));
    },
    setWearableSyncReviewRequired: (update) => {
      reviewRequired = typeof update === "function" ? update(reviewRequired) : update;
      reviewRequiredHistory.push(reviewRequired);
    },
    setWearableSyncReviewItems: (update) => {
      reviewItems = typeof update === "function" ? update(reviewItems) : update;
      reviewItemsHistory.push(JSON.parse(JSON.stringify(reviewItems)));
    },
  };
  const modules = loadBehaviorModule("data/wearableWatchSync.ts", {
    "react-native": env.reactNative,
    "@react-native-async-storage/async-storage": storage,
    "@/data/performanceDiagnostics": performance,
  });
  return {
    options,
    refs,
    modules,
    state: {
      get issues() { return issues; },
      get reviewItems() { return reviewItems; },
      get reviewRequired() { return reviewRequired; },
      issuesHistory,
      reviewItemsHistory,
      reviewRequiredHistory,
      persistSnapshots,
    },
  };
}

function watchEventPayload(overrides = {}) {
  return {
    id: "e1",
    matchId: "m1",
    kind: "goal",
    side: "us",
    recordedAt: "2026-10-26T09:30:00.000Z",
    actorPlayerId: "p1",
    ...overrides,
  };
}

function nativeInboxPayload(events) {
  return JSON.stringify(events.map((event) => JSON.stringify(event)));
}

async function flushAsyncWork() {
  for (let index = 0; index < 10; index += 1) await Promise.resolve();
  await new Promise((resolve) => setImmediate(resolve));
  for (let index = 0; index < 10; index += 1) await Promise.resolve();
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const watchPlayers = [
  makeWatchPlayer("p1", "Alex", "Kim"),
  makeWatchPlayer("p2", "Jordan", "Lee"),
  makeWatchPlayer("p3", "Sam", "Diaz"),
];
const watchMatches = [
  makeWatchMatch({
    goals: [{ id: "g1" }, { id: "g2" }],
    opponentEvents: [{ type: "goal", id: "og1" }, { type: "shot", id: "os1" }],
    absentPlayerIds: ["p3"],
  }),
  makeWatchMatch({ id: "m2", status: "scheduled", opponentName: "Lakeside" }),
  makeWatchMatch({ id: "m3", status: "ended", opponentName: "Old" }),
  makeWatchMatch({ id: "m4", status: "second-half", opponentName: "Current" }),
];

function makeWatchPracticeSession(overrides = {}) {
  return {
    id: "pr1",
    date: "2026-10-26",
    time: "17:30",
    title: "Touch and turn",
    notes: "",
    createdAt: "2026-10-20T10:00:00.000Z",
    updatedAt: "2026-10-20T10:00:00.000Z",
    drills: [
      { id: "d1", name: "Gates and turns", notes: "Use both feet.", skillKeys: ["firstTouch", "ballControl"] },
    ],
    attendance: [
      { playerId: "p1", playerName: "Alex", jerseyNumber: "8", status: "present" },
      { playerId: "p2", playerName: "Jordan", jerseyNumber: "12", status: null },
    ],
    observations: [],
    ...overrides,
  };
}

function testWatchContext() {
  const { buildWearableContextJson } = loadBehaviorModule("data/wearableContext.ts");
  const layout = { screenMode: "round", actionOrder: { us: ["goal"], them: ["shot"] } };
  const practiceSessions = [
    makeWatchPracticeSession(),
    makeWatchPracticeSession({ id: "pr2", date: "2026-11-02", time: null, title: "  " }),
  ];
  const parsed = JSON.parse(buildWearableContextJson({
    teamName: "Northstar",
    teamAbbreviation: "NSC",
    scoreboardLabelMode: "us-them",
    ourScoreSide: "right",
    wearableLayout: layout,
    activeMatchId: "m1",
    players: watchPlayers,
    matches: watchMatches,
    practiceSessions,
  }));
  assert.deepEqual(parsed.wearableLayout, layout, "the watch context carries the selected wearable layout");
  assert.equal(parsed.teamName, "Northstar");
  assert.equal(parsed.teamAbbreviation, "NSC");
  assert.equal(parsed.scoreboardLabelMode, "us-them");
  assert.equal(parsed.ourScoreSide, "right");
  assert.equal(parsed.activeMatchId, "m1");
  assert.deepEqual(parsed.match.goalEventIds, ["g1", "g2", "og1"],
    "the watch context lists our goals and opponent goals for overlay matching");
  assert.deepEqual(parsed.matches.map((match) => match.id), ["m1", "m2", "m4"],
    "the watch receives the active match plus scheduled and live matches");
  assert.equal(parsed.match.ourScore, 2);
  assert.equal(parsed.match.theirScore, 1);
  assert.equal(parsed.match.currentKeeperId, "p1");
  assert.equal(parsed.match.isInProgress, true);
  assert.deepEqual(parsed.players.map((player) => player.id), ["p1", "p2"],
    "absent players are left out of the watch context");
  assert.equal(parsed.players[0].name, "Alex");
  assert.equal(parsed.players[0].isGoalkeeper, true);
  assert.equal(parsed.players[0].isOnField, true);
  assert.equal(parsed.match.goalEventIds.includes("os1"), false);
  assert.equal(parsed.version, 4, "the watch context includes practice sessions");
  assert.match(parsed.today, /^\d{4}-\d{2}-\d{2}$/,
    "the watch context sends the phone's local date for the today-first picker");
  assert.deepEqual(parsed.practice.sessions.map((session) => session.id), ["pr2", "pr1"],
    "practice sessions reach the watch ordered by date");
  assert.equal(parsed.practice.sessions[0].title, "Practice",
    "untitled practices get a readable watch title");
  assert.equal(parsed.practice.sessions[1].title, "Touch and turn");
  assert.equal(parsed.practice.sessions[1].time, "17:30");
  assert.deepEqual(parsed.practice.sessions[1].drills[0].skillLabels, ["First touch", "Ball control"],
    "drill target skills are sent to the watch as labels");
  assert.equal(parsed.practice.sessions[1].drills[0].notes, "Use both feet.");
  assert.equal(parsed.practice.sessions[1].attendance[0].status, "present");
  assert.equal(parsed.practice.sessions[1].attendance[1].status, "",
    "unmarked practice attendance is normalized for the watch");
  console.log("PASS: the watch context includes the layout, available players, goal event ids, and practice sessions.");
}

function testWearableEventImport() {
  const loadFile = createModuleLoader({});
  const { parseWearableEvent } = loadFile(path.join(projectRoot, "data/wearableSync.ts"));
  const { importWearableEvent } = loadFile(path.join(projectRoot, "data/wearableEventImport.ts"));
  const log = [];
  const handlers = createWatchHandlers(log);
  const data = {
    players: watchPlayers,
    matches: [
      makeWatchMatch(),
      makeWatchMatch({ id: "scheduled", status: "scheduled" }),
      makeWatchMatch({ id: "away", status: "first-half", absentPlayerIds: ["p1"] }),
    ],
  };
  const missingMatch = parseWearableEvent(watchEventPayload({ matchId: "missing" }));
  assert.equal(
    importWearableEvent(missingMatch, data, handlers),
    "The watch event is waiting for its match to be available on this phone.",
  );
  const scheduledGoal = parseWearableEvent(watchEventPayload({ matchId: "scheduled" }));
  assert.equal(
    importWearableEvent(scheduledGoal, data, handlers),
    "Start the match on the phone before recording watch events.",
  );
  const absentGoal = parseWearableEvent(watchEventPayload({ matchId: "away" }));
  assert.equal(importWearableEvent(absentGoal, data, handlers), "Choose an available scorer in the watch app.");

  const goal = parseWearableEvent(watchEventPayload({ assisterPlayerId: "p2" }));
  assert.equal(importWearableEvent(goal, data, handlers), null);
  assert.deepEqual(log.pop(), [
    "addGoal", "m1", "p1", "p2", "open-play", "", "2026-10-26T09:30:00.000Z", null, "wear_e1",
  ]);

  const keyPass = parseWearableEvent({
    id: "pass-1", matchId: "m1", kind: "good-pass", side: "us",
    recordedAt: "2026-10-26T09:30:00.000Z", fromPlayerId: "p1", toPlayerId: "p2",
  });
  assert.equal(importWearableEvent(keyPass, data, handlers), null);
  assert.equal(log.pop()[0], "addMatchAction");
  const samePass = { ...keyPass, id: "pass-2", toPlayerId: "p1" };
  assert.equal(importWearableEvent(samePass, data, handlers), "The passer and receiver must be different players.");
  console.log("PASS: watch events import into the current phone match and report clear errors.");
}

async function testWatchSyncSettings() {
  const { WEARABLE_SYNC_REVIEW_KEY, WEARABLE_PROCESSED_EVENTS_KEY, WEARABLE_AUTO_IMPORT_PAUSED_KEY } =
    loadBehaviorModule("data/wearableSync.ts");
  const storage = makeAsyncStorage({
    [WEARABLE_SYNC_REVIEW_KEY]: JSON.stringify({
      accepted: true,
      backlogIds: ["b1", "", 7],
      approvedIds: ["a1", null],
    }),
    [WEARABLE_PROCESSED_EVENTS_KEY]: JSON.stringify(["p1", "", "p2", 5]),
    [WEARABLE_AUTO_IMPORT_PAUSED_KEY]: "true",
  });
  const env = makeReactNativeEnv();
  const module = loadBehaviorModule("data/wearableWatchSync.ts", {
    "react-native": env.reactNative,
    "@react-native-async-storage/async-storage": storage,
    "@/data/performanceDiagnostics": { performanceNow: () => 10, recordWearablePoll: () => {} },
  });
  const settings = await module.loadWearableSyncSettings();
  assert.equal(settings.accepted, true);
  assert.deepEqual([...settings.backlogIds], ["b1"]);
  assert.deepEqual([...settings.approvedIds], ["a1"]);
  assert.deepEqual([...settings.processedIds], ["p1", "p2"]);
  assert.equal(settings.paused, true);
  module.saveWearableSyncPaused(false);
  await flushAsyncWork();
  assert.equal(storage.store.get(WEARABLE_AUTO_IMPORT_PAUSED_KEY), "false",
    "pausing watch auto import saves the paused preference key");
  module.saveWearableSyncPaused(true);
  await flushAsyncWork();
  assert.equal((await module.loadWearableSyncSettings()).paused, true);
  const fallback = module.parseWearableSyncSettings(null, null, null);
  assert.equal(fallback.accepted, false);
  assert.equal(fallback.paused, false);
  assert.equal(fallback.backlogIds.size, 0);
  console.log("PASS: watch sync settings load and save the paused, review, and processed state.");
}

async function testWatchSyncControllerFlow() {
  const log = [];
  const ackCalls = [];
  const publishedContexts = [];
  const pollRecords = [];
  let pendingEventsCalls = 0;
  let currentPayload = nativeInboxPayload([watchEventPayload()]);
  const bridge = {
    async syncContext(json) { publishedContexts.push(json); },
    async getPendingEvents() {
      pendingEventsCalls += 1;
      return currentPayload;
    },
    async acknowledgeEvent(eventId) {
      ackCalls.push(eventId);
      return 1;
    },
  };
  const env = makeReactNativeEnv({ bridge });
  const storage = makeAsyncStorage();
  const performance = {
    performanceNow: () => 500,
    recordWearablePoll: (record) => pollRecords.push(record),
  };
  const harness = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers: createWatchHandlers(log),
    performance,
  });
  const stop = harness.modules.startWearableWatchSync(harness.options);
  await flushAsyncWork();

  assert.deepEqual(publishedContexts, [harness.options.wearableContextJson]);
  assert.equal(pendingEventsCalls, 1);
  assert.equal(env.emitterModules[0], bridge, "the watch bridge native module creates the event emitter");
  assert.equal(env.inboxListeners.has("wearableInboxChanged"), true,
    "the phone listens for watch inbox changes");
  assert.deepEqual(log, [[
    "addGoal", "m1", "p1", null, "open-play", "", "2026-10-26T09:30:00.000Z", null, "wear_e1",
  ]]);
  assert.deepEqual(ackCalls, ["e1"]);
  assert.equal(harness.state.persistSnapshots.length, 1);
  assert.equal(storage.writes.filter(([key]) => key.includes("wearable-processed-events")).length, 1);
  assert.deepEqual(harness.state.issues, []);
  assert.equal(harness.refs.wearablePendingPollRef.current, false);
  assert.equal(pollRecords.length, 1);
  assert.equal(pollRecords[0].queueSize, 1);
  assert.equal(pollRecords[0].failed, false);

  currentPayload = "[]";
  env.emitInboxChanged();
  await flushAsyncWork();
  assert.equal(pendingEventsCalls, 2, "watch inbox changes trigger a new read");
  assert.equal(publishedContexts.length, 1, "an unchanged context is not published again");

  const pollsBeforeWait = pendingEventsCalls;
  await sleep(40);
  assert.equal(pendingEventsCalls, pollsBeforeWait, "watch polling does not run on a fixed interval");

  stop();
  env.emitInboxChanged();
  await flushAsyncWork();
  assert.equal(pendingEventsCalls, pollsBeforeWait, "a stopped watch sync ignores further inbox events");
  console.log("PASS: the phone publishes context, imports watch events, and polls on inbox changes only.");
}

async function testWatchSyncPauseAndAppState() {
  const log = [];
  const bridge = {
    async syncContext() {},
    async getPendingEvents() { return newPendingInbox; },
    async acknowledgeEvent() { return 1; },
  };
  let newPendingInbox = "[]";
  let pendingCalls = 0;
  const baseBridge = {
    async syncContext() {},
    async getPendingEvents() { pendingCalls += 1; return newPendingInbox; },
    async acknowledgeEvent() { return 1; },
  };
  void bridge;
  const env = makeReactNativeEnv({ bridge: baseBridge });
  const storage = makeAsyncStorage();
  const performance = { performanceNow: () => 1, recordWearablePoll: () => {} };

  const paused = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers: createWatchHandlers(log),
    paused: true,
    performance,
  });
  const stopPaused = paused.modules.startWearableWatchSync(paused.options);
  await flushAsyncWork();
  assert.equal(pendingCalls, 0, "paused watch sync does not read the watch queue");
  env.emitInboxChanged();
  await flushAsyncWork();
  assert.equal(pendingCalls, 0, "paused watch sync ignores inbox change events");
  stopPaused();

  const backgroundEnv = makeReactNativeEnv({ appState: "background", bridge: baseBridge });
  const background = createSyncHarness({
    env: backgroundEnv,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers: createWatchHandlers(log),
    performance,
  });
  const stopBackground = background.modules.startWearableWatchSync(background.options);
  await flushAsyncWork();
  assert.equal(pendingCalls, 0, "watch sync does not poll while the phone app is in the background");
  backgroundEnv.setAppState("active");
  await flushAsyncWork();
  assert.equal(pendingCalls, 1, "returning to the active app publishes context and polls");
  stopBackground();
  console.log("PASS: paused or backgrounded apps do not poll the watch queue.");
}

async function testWatchSyncReviewAndMalformedInbox() {
  let pendingCalls = 0;
  let currentPayload = nativeInboxPayload([watchEventPayload()]);
  const bridge = {
    async syncContext() {},
    async getPendingEvents() { pendingCalls += 1; return currentPayload; },
    async acknowledgeEvent() { throw new Error("should not acknowledge before review"); },
  };
  const env = makeReactNativeEnv({ bridge });
  const storage = makeAsyncStorage();
  const performance = { performanceNow: () => 1, recordWearablePoll: () => {} };
  const log = [];
  const handlers = createWatchHandlers(log);

  const review = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers,
    reviewAccepted: false,
    performance,
  });
  const stopReview = review.modules.startWearableWatchSync(review.options);
  await flushAsyncWork();
  assert.equal(review.state.reviewRequired, true);
  assert.equal(review.state.reviewItems.length, 1);
  assert.equal(review.state.reviewItems[0].eventId, "e1");
  assert.equal(review.state.reviewItems[0].canImport, true);
  assert.equal(review.state.reviewItems[0].reason, "Ready to import after review.");
  assert.deepEqual(review.state.issues, []);
  assert.equal(review.refs.wearablePendingPollRef.current, true);
  assert.equal(log.length, 0, "unreviewed events are not imported");
  stopReview();

  currentPayload = nativeInboxPayload([{
    id: "malformed-watch-event",
    matchId: "m1",
    kind: "shot",
    side: "us",
    recordedAt: "not-a-date",
  }]);
  const malformed = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers,
    performance,
  });
  const stopMalformed = malformed.modules.startWearableWatchSync(malformed.options);
  await flushAsyncWork();
  assert.equal(malformed.state.issues.length, 1);
  assert.equal(malformed.state.issues[0].eventId, "malformed-watch-event");
  assert.equal(malformed.refs.wearablePendingPollRef.current, true);
  assert.equal(log.length, 0);
  stopMalformed();
  void pendingCalls;

  currentPayload = nativeInboxPayload([watchEventPayload({ matchId: "missing-match" })]);
  const missing = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers,
    performance,
  });
  const stopMissing = missing.modules.startWearableWatchSync(missing.options);
  await flushAsyncWork();
  assert.equal(missing.state.issues.length, 1);
  assert.equal(
    missing.state.issues[0].reason,
    "The watch event is waiting for its match to be available on this phone.",
  );
  assert.equal(missing.refs.wearablePendingPollRef.current, true);
  assert.equal(log.length, 0);
  stopMissing();
  console.log("PASS: watch events wait for review, and malformed or unmatched events stay queued with clear issues.");
}

async function testWatchSyncAckRetry() {
  const log = [];
  const ackCalls = [];
  let ackAttempt = 0;
  const bridge = {
    async syncContext() {},
    async getPendingEvents() { return nativeInboxPayload([watchEventPayload()]); },
    async acknowledgeEvent(eventId) {
      ackCalls.push(eventId);
      ackAttempt += 1;
      if (ackAttempt === 1) throw new Error("watch offline");
      return 1;
    },
  };
  const env = makeReactNativeEnv({ bridge });
  const storage = makeAsyncStorage();
  const performance = { performanceNow: () => 1, recordWearablePoll: () => {} };
  const harness = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers: createWatchHandlers(log),
    performance,
  });
  const stop = harness.modules.startWearableWatchSync(harness.options);
  await flushAsyncWork();

  assert.equal(log.length, 1, "the event is imported once");
  assert.equal(harness.state.persistSnapshots.length, 1, "local persistence runs once");
  assert.equal(ackCalls.length, 1);
  assert.equal(harness.state.issues.length, 1);
  assert.match(harness.state.issues[0].reason, /saved this event but could not clear it/);
  assert.equal(harness.refs.wearablePendingPollRef.current, true);
  assert.equal(storage.writes.filter(([key]) => key.includes("wearable-processed-events")).length, 1,
    "the durable receipt is saved before acknowledgement retries");

  harness.refs.wearablePollRef.current();
  await flushAsyncWork();
  assert.equal(ackCalls.length, 2, "a failed acknowledgement is retried");
  assert.equal(log.length, 1, "the unacknowledged event is not applied twice");
  assert.equal(harness.state.persistSnapshots.length, 1);
  assert.deepEqual(harness.state.issues, []);
  assert.equal(harness.refs.wearablePendingPollRef.current, false);
  stop();
  console.log("PASS: the phone retries watch acknowledgements without importing an event twice.");
}

async function testWatchSyncCancellationStopsEventLoop() {
  const log = [];
  const ackCalls = [];
  let stop;
  const bridge = {
    async syncContext() {},
    async getPendingEvents() {
      return nativeInboxPayload([
        watchEventPayload({ id: "e1", recordedAt: "2026-10-26T09:30:00.000Z" }),
        watchEventPayload({ id: "e2", recordedAt: "2026-10-26T09:31:00.000Z" }),
      ]);
    },
    async acknowledgeEvent(eventId) {
      ackCalls.push(eventId);
      return 1;
    },
  };
  const env = makeReactNativeEnv({ bridge });
  const storage = makeAsyncStorage();
  const performance = { performanceNow: () => 1, recordWearablePoll: () => {} };
  const handlers = createWatchHandlers(log);
  const addGoal = handlers.addGoal;
  handlers.addGoal = (...args) => {
    const result = addGoal(...args);
    stop();
    return result;
  };
  const harness = createSyncHarness({
    env,
    storage,
    data: { players: watchPlayers, matches: [makeWatchMatch()] },
    handlers,
    performance,
  });
  stop = harness.modules.startWearableWatchSync(harness.options);
  await flushAsyncWork();

  assert.equal(log.length, 1, "only the first event imports after the sync is cancelled");
  assert.deepEqual(ackCalls, ["e1"], "the remaining queued event stays on the watch");
  console.log("PASS: cancelling watch sync stops the remaining queued event imports.");
}

async function testWatchSyncReviewActions() {
  const { WEARABLE_SYNC_REVIEW_KEY } = loadBehaviorModule("data/wearableSync.ts");
  const acknowledgeCalls = [];
  const bridge = {
    async acknowledgeEvent(eventId) {
      acknowledgeCalls.push(eventId);
      return eventId === "e1" ? 1 : 0;
    },
  };
  const env = makeReactNativeEnv({ bridge });
  const storage = makeAsyncStorage();
  const reviewModule = loadBehaviorModule("data/wearableSyncReview.ts", {
    "react-native": env.reactNative,
    "@react-native-async-storage/async-storage": storage,
  });
  const item = (eventId, kind = "goal") => ({
    key: eventId,
    eventId,
    kind,
    matchId: "m1",
    recordedAt: "2026-10-26T09:30:00.000Z",
    reason: "Ready to import after review.",
    summary: null,
    canImport: true,
  });
  const setValue = (setter, initial) => {
    let current = initial;
    return {
      set(value) {
        current = typeof value === "function" ? value(current) : value;
      },
      get current() { return current; },
    };
  };
  const backlogIdsRef = { current: new Set(["old"]) };
  const approvedIdsRef = { current: new Set() };
  const accepted = setValue(null, false);
  const required = setValue(null, false);
  const items = setValue(null, [item("e1"), item("e2", "foul")]);
  let pollCount = 0;
  reviewModule.approveWearableSyncReview({
    eventIds: ["e1"],
    items: items.current,
    backlogIdsRef,
    approvedIdsRef,
    setReviewAccepted: accepted.set,
    setReviewRequired: required.set,
    setReviewItems: items.set,
    pollRef: { current: () => { pollCount += 1; } },
  });
  await flushAsyncWork();
  assert.deepEqual([...backlogIdsRef.current], ["old", "e1", "e2"]);
  assert.deepEqual([...approvedIdsRef.current], ["e1"]);
  assert.equal(accepted.current, true);
  assert.equal(required.current, true);
  assert.deepEqual(items.current.map((entry) => entry.eventId), ["e2"]);
  assert.equal(pollCount, 1, "approving review requests another watch poll");
  const savedReview = JSON.parse(storage.store.get(WEARABLE_SYNC_REVIEW_KEY));
  assert.equal(savedReview.accepted, true);
  assert.deepEqual(savedReview.backlogIds, ["old", "e1", "e2"]);
  assert.deepEqual(savedReview.approvedIds, ["e1"]);

  let discardPollCount = 0;
  const discardBacklog = { current: new Set(["e1", "e2"]) };
  const discardApproved = { current: new Set(["e1"]) };
  const discardItems = setValue(null, [item("e1"), item("e2")]);
  const discardRequired = setValue(null, true);
  await assert.rejects(
    reviewModule.discardWearableSyncReview({
      eventIds: ["e1", "e2", "e1"],
      items: discardItems.current,
      reviewAccepted: true,
      backlogIdsRef: discardBacklog,
      approvedIdsRef: discardApproved,
      setReviewRequired: discardRequired.set,
      setReviewItems: discardItems.set,
      pollRef: { current: () => { discardPollCount += 1; } },
    }),
    /1 removed; 1 could not be removed/,
  );
  assert.deepEqual([...discardBacklog.current], ["e2"]);
  assert.deepEqual([...discardApproved.current], []);
  assert.deepEqual(discardItems.current.map((entry) => entry.eventId), ["e2"]);
  assert.equal(discardRequired.current, true);
  assert.equal(discardPollCount, 1, "discarding review events requests another watch poll");
  assert.deepEqual(acknowledgeCalls, ["e1", "e2"]);

  const webEnv = makeReactNativeEnv({ platform: "web", bridge });
  const webReview = loadBehaviorModule("data/wearableSyncReview.ts", {
    "react-native": webEnv.reactNative,
    "@react-native-async-storage/async-storage": makeAsyncStorage(),
  });
  await assert.rejects(
    webReview.discardWearableSyncReview({
      eventIds: ["e1"],
      items: [item("e1")],
      reviewAccepted: true,
      backlogIdsRef: { current: new Set() },
      approvedIdsRef: { current: new Set() },
      setReviewRequired: () => {},
      setReviewItems: () => {},
      pollRef: { current: () => {} },
    }),
    /Watch queue controls are unavailable on this device/,
  );
  console.log("PASS: review approval and discard update the saved review state and request a new poll.");
}

function collectElementText(node) {
  if (node == null || node === false || node === true) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(collectElementText).join("");
  if (typeof node === "object" && node.props) return collectElementText(node.props.children);
  return "";
}

function testWatchSyncPanelsRender() {
  const panelModule = loadBehaviorModule("components/gameday/WatchSyncPanels.tsx", {
    "@expo/vector-icons": { Feather: () => null },
    "react-native": { Alert: { alert: () => {} }, View: "View" },
    "@/components/AppControls": { AppPressable: "Pressable", AppText: "Text" },
    "@/components/EventProgress": { EventProgress: () => null },
    "@/components/surfacePalette": { contentCardPalette: () => ({}) },
    "@/components/submenuChoicePalette": { submenuTogglePalette: () => ({}) },
    "@/data/dateFormat": { formatDateTime: () => "formatted time" },
    "./gamedayStyles": { styles: {} },
  });
  const colors = {};
  const baseProps = {
    colors,
    dateFormat: "mdy",
    matches: [makeWatchMatch()],
    watchSyncExpanded: true,
    onToggleExpanded: () => {},
    allWatchSyncIssuesVisible: true,
    onToggleAllVisible: () => {},
  };
  const issue = {
    key: "e1",
    eventId: "e1",
    kind: "good-pass",
    matchId: "m1",
    recordedAt: null,
    reason: "Ready to import after review.",
    summary: null,
    canImport: true,
  };
  assert.equal(panelModule.WatchSyncIssuesPanel({
    ...baseProps,
    wearableSyncIssues: [],
  }), null, "the sync issues panel stays hidden without issues");
  const panel = panelModule.WatchSyncIssuesPanel({
    ...baseProps,
    wearableSyncIssues: [issue],
  });
  assert.equal(panel.props.testID, "gameday-watch-sync-issues");
  const text = collectElementText(panel);
  assert.match(text, /Watch Sync · 1 need attention/);
  assert.match(text, /Key pass/);
  const practiceIssue = {
    key: "e2",
    eventId: "e2",
    kind: "practice-attendance",
    matchId: null,
    practiceId: "pr1",
    recordedAt: null,
    reason: "The watch event is waiting for its practice session to be available on this phone.",
    summary: "Practice · Alex · present",
    canImport: true,
  };
  const practicePanel = panelModule.WatchSyncIssuesPanel({
    ...baseProps,
    wearableSyncIssues: [issue, practiceIssue],
  });
  const practiceText = collectElementText(practicePanel);
  assert.match(practiceText, /Watch Sync · 2 need attention/);
  assert.match(practiceText, /Practice attendance/);
  assert.match(practiceText, /For: Practice session/);
  assert.match(practiceText, /The watch event is waiting for its practice session to be available on this phone\./);
  assert.doesNotMatch(practiceText, /Match not identified/);
  console.log("PASS: the Game Day watch sync panel renders its issue list, practice attendance labels, and test target.");
}

async function testWatchPracticeAttendance() {
  const { parseWearableEvent, summarizeWearableEvent } = loadBehaviorModule("data/wearableSync.ts");
  const { importWearableEvent } = loadBehaviorModule("data/wearableEventImport.ts");
  const practiceSessions = [makeWatchPracticeSession()];
  const practicePayload = {
    id: "practice-1",
    kind: "practice-attendance",
    recordedAt: "2026-10-26T17:30:00.000Z",
    practiceId: "pr1",
    playerId: "p1",
    attendanceStatus: "present",
  };
  const event = parseWearableEvent(practicePayload);
  assert.ok(event, "practice attendance events are valid without a match");
  assert.equal(event.matchId, "");
  assert.equal(event.practiceId, "pr1");
  assert.equal(event.playerId, "p1");
  assert.equal(event.attendanceStatus, "present");
  assert.equal(summarizeWearableEvent(event, (id) => (id === "p1" ? "Alex" : id)),
    "Practice · Alex · present", "practice attendance events summarize clearly");
  assert.equal(parseWearableEvent({ ...practicePayload, attendanceStatus: undefined }), null,
    "practice attendance requires a status");
  assert.equal(parseWearableEvent({ ...practicePayload, attendanceStatus: "late" }), null,
    "practice attendance rejects unknown statuses");
  assert.equal(parseWearableEvent({ ...practicePayload, practiceId: undefined }), null,
    "practice attendance requires a practice session");
  assert.equal(parseWearableEvent({ ...practicePayload, playerId: undefined }), null,
    "practice attendance requires a player");

  const log = [];
  const handlers = {
    ...createWatchHandlers(log),
    recordPracticeAttendance: (...args) => log.push(["recordPracticeAttendance", ...args]),
  };
  const data = { players: watchPlayers, matches: [], practiceSessions };
  assert.equal(importWearableEvent(event, data, handlers), null);
  assert.deepEqual(log.pop(), [
    "recordPracticeAttendance", "pr1", "p1", "present", "2026-10-26T17:30:00.000Z",
  ], "practice attendance imports into the matching practice session");
  assert.equal(
    importWearableEvent(parseWearableEvent({ ...practicePayload, id: "practice-missing", practiceId: "missing" }), data, handlers),
    "The watch event is waiting for its practice session to be available on this phone.",
  );
  assert.equal(
    importWearableEvent(parseWearableEvent({ ...practicePayload, id: "practice-player", playerId: "p9" }), data, handlers),
    "Choose a player from the practice roster in the watch app.",
  );
  assert.equal(
    importWearableEvent(
      parseWearableEvent({ ...practicePayload, id: "practice-unsupported", attendanceStatus: "absent" }),
      { players: watchPlayers, matches: [] },
      handlers,
    ),
    "The watch event is waiting for its practice session to be available on this phone.",
    "practice events stay queued when practice data is not loaded",
  );

  const performance = { performanceNow: () => 1, recordWearablePoll: () => {} };
  const reviewBridge = {
    async syncContext() {},
    async getPendingEvents() { return nativeInboxPayload([practicePayload]); },
    async acknowledgeEvent() { throw new Error("should not acknowledge before review"); },
  };
  const reviewEnv = makeReactNativeEnv({ bridge: reviewBridge });
  const review = createSyncHarness({
    env: reviewEnv,
    storage: makeAsyncStorage(),
    data,
    handlers,
    reviewAccepted: false,
    performance,
  });
  const stopReview = review.modules.startWearableWatchSync(review.options);
  await flushAsyncWork();
  assert.equal(review.state.reviewRequired, true);
  assert.equal(review.state.reviewItems.length, 1);
  assert.equal(review.state.reviewItems[0].kind, "practice-attendance");
  assert.equal(review.state.reviewItems[0].matchId, null);
  assert.equal(review.state.reviewItems[0].reason, "Ready to import after review.");
  stopReview();

  const acceptedLog = [];
  const ackCalls = [];
  const acceptedHandlers = {
    ...createWatchHandlers(acceptedLog),
    recordPracticeAttendance: (...args) => acceptedLog.push(["recordPracticeAttendance", ...args]),
  };
  const acceptedEnv = makeReactNativeEnv({
    bridge: {
      async syncContext() {},
      async getPendingEvents() { return nativeInboxPayload([practicePayload]); },
      async acknowledgeEvent(eventId) { ackCalls.push(eventId); return 1; },
    },
  });
  const accepted = createSyncHarness({
    env: acceptedEnv,
    storage: makeAsyncStorage(),
    data,
    handlers: acceptedHandlers,
    performance,
  });
  const stopAccepted = accepted.modules.startWearableWatchSync(accepted.options);
  await flushAsyncWork();
  assert.deepEqual(acceptedLog, [[
    "recordPracticeAttendance", "pr1", "p1", "present", "2026-10-26T17:30:00.000Z",
  ]], "accepted practice attendance syncs from the watch and applies once");
  assert.deepEqual(ackCalls, ["practice-1"]);
  assert.deepEqual(accepted.state.issues, []);
  stopAccepted();
  console.log("PASS: watch practice attendance events validate, wait for review, and update the practice roster.");
}

async function runWatchSyncBehaviorChecks() {
  testWatchContext();
  testWearableEventImport();
  await testWatchSyncSettings();
  await testWatchSyncControllerFlow();
  await testWatchSyncPauseAndAppState();
  await testWatchSyncReviewAndMalformedInbox();
  await testWatchSyncAckRetry();
  await testWatchSyncCancellationStopsEventLoop();
  await testWatchSyncReviewActions();
  await testWatchPracticeAttendance();
  testWatchSyncPanelsRender();
}

module.exports = { runWatchSyncBehaviorChecks };
