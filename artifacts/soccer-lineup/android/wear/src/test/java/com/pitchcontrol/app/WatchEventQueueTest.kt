package com.pitchcontrol.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class WatchEventQueueTest {
  private lateinit var context: Context
  private lateinit var prefs: android.content.SharedPreferences

  @Before
  fun setUp() {
    context = RuntimeEnvironment.getApplication()
    prefs = context.getSharedPreferences(WatchEventQueue.storeName, Context.MODE_PRIVATE)
    prefs.edit().clear().apply()
  }

  private fun matchJson(
    id: String,
    ourScore: Int = 0,
    theirScore: Int = 0,
    goalEventIds: List<String> = emptyList(),
  ) = JSONObject()
    .put("id", id)
    .put("gameNumber", 4)
    .put("opponentName", "Riverside")
    .put("opponentAbbreviation", "RIV")
    .put("teamSide", "home")
    .put("date", "2026-10-26")
    .put("time", "09:30")
    .put("status", "first-half")
    .put("ourScore", ourScore)
    .put("theirScore", theirScore)
    .put("elapsedSeconds", 42)
    .put("isInProgress", true)
    .put("players", JSONArray().put(JSONObject().put("id", "p1").put("name", "Alex").put("isOnField", true)))
    .put("goalEventIds", JSONArray(goalEventIds))

  private fun contextJson(
    matches: JSONArray,
    activeMatchId: String? = null,
    layout: JSONObject? = null,
    legacyMatch: JSONObject? = null,
  ) = JSONObject()
    .put("version", 3)
    .put("teamName", "Northstar")
    .put("teamAbbreviation", "NSC")
    .put("scoreboardLabelMode", "us-them")
    .put("ourScoreSide", "right")
    .put("activeMatchId", activeMatchId ?: JSONObject.NULL)
    .put("matches", matches)
    .apply {
      if (layout != null) put("wearableLayout", layout)
      if (legacyMatch != null) put("match", legacyMatch)
    }
    .toString()

  @Test
  fun `readContext parses and normalizes the phone wearable layout`() {
    val layout = JSONObject()
      .put("screenMode", "scroll")
      .put("sectionOrder", JSONArray(listOf("clock", "clock", "unknown", "match")))
      .put("hiddenSections", JSONArray(listOf("sync-status", "match", "button-mapping")))
      .put(
        "actionOrder",
        JSONObject()
          .put("us", JSONArray(listOf("shot", "shot", "invalid")))
          .put("them", JSONArray(listOf("tackle"))),
      )
      .put(
        "buttonStyles",
        JSONObject()
          .put("us_goal", JSONObject().put("shape", "pill").put("size", "large"))
          .put("them_shot", JSONObject().put("shape", "unexpected").put("size", "compact"))
          .put("match_picker", JSONObject().put("shape", "square").put("size", "compact")),
      )
    prefs.edit().putString(
      WatchEventQueue.contextPreferenceKey,
      contextJson(JSONArray(listOf(matchJson("m1"))), activeMatchId = "m1", layout = layout),
    ).apply()

    val parsedContext = WatchEventQueue(context).readContext()
    assertNotNull(parsedContext)
    val parsedLayout = parsedContext!!.layout
    assertEquals("scroll", parsedLayout.screenMode)
    assertEquals(listOf("clock", "match", "scoreboard"), parsedLayout.sectionOrder.take(3))
    assertEquals(setOf("sync-status", "button-mapping"), parsedLayout.hiddenSections)
    assertEquals(listOf("shot", "goal", "save", "tackle"), parsedLayout.actionOrder["us"])
    assertEquals(listOf("tackle", "goal", "shot", "save"), parsedLayout.actionOrder["them"])
    assertEquals(WatchButtonStyle("pill", "large"), parsedLayout.styleFor("us_goal"))
    assertEquals(WatchButtonStyle("rounded", "compact"), parsedLayout.styleFor("them_shot"))
    assertEquals(WatchButtonStyle("square", "compact"), parsedLayout.styleFor("match_picker"))
    assertTrue(parsedLayout.styleFor("unused_button") == WatchButtonStyle())
  }

  @Test
  fun `readContext follows the phone active match before the saved watch selection`() {
    val matches = JSONArray(listOf(matchJson("m1"), matchJson("m2")))
    prefs.edit()
      .putString(WatchEventQueue.contextPreferenceKey, contextJson(matches, activeMatchId = "m2"))
      .putString("selected_match_id", "m1")
      .apply()

    assertEquals("m2", WatchEventQueue(context).readContext()?.match?.id)
    assertEquals("m2", prefs.getString("selected_match_id", null))

    prefs.edit()
      .putString(WatchEventQueue.contextPreferenceKey, contextJson(matches, activeMatchId = null))
      .putString("selected_match_id", "m1")
      .apply()
    assertEquals("m1", WatchEventQueue(context).readContext()?.match?.id)

    prefs.edit()
      .putString(WatchEventQueue.contextPreferenceKey, contextJson(matches, activeMatchId = null))
      .remove("selected_match_id")
      .apply()
    assertEquals("m1", WatchEventQueue(context).readContext()?.match?.id)
    assertEquals("m1", prefs.getString("selected_match_id", null))
  }

  @Test
  fun `readContext applies pending goal overlays and keeps unconfirmed optimistic goals`() {
    val matches = JSONArray(listOf(
      matchJson("m1", ourScore = 1, theirScore = 0, goalEventIds = listOf("wear_us-confirmed")),
    ))
    val payloads = mapOf(
      "us-unconfirmed" to JSONObject().put("matchId", "m1").put("side", "us").toString(),
      "them-unconfirmed" to JSONObject().put("matchId", "m1").put("side", "them").toString(),
      "us-confirmed" to JSONObject().put("matchId", "m1").put("side", "us").toString(),
      "pending-confirmed" to JSONObject().put("matchId", "m1").put("side", "them").toString(),
    )
    prefs.edit()
      .putString(WatchEventQueue.contextPreferenceKey, contextJson(matches, activeMatchId = "m1"))
      .putStringSet(
        WatchEventQueue.optimisticGoalIdsPreferenceKey,
        setOf("us-unconfirmed", "them-unconfirmed", "us-confirmed", "missing", "pending-confirmed"),
      )
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("pending-confirmed"))
      .apply()
    prefs.edit()
      .putStringSet(
        WatchEventQueue.optimisticGoalIdsPreferenceKey,
        setOf("us-unconfirmed", "them-unconfirmed", "us-confirmed", "missing", "pending-confirmed"),
      )
      .apply()
    payloads.forEach { (id, payload) -> prefs.edit().putString(id, payload).apply() }
    val confirmingMatch = matchJson(
      "m1",
      ourScore = 1,
      theirScore = 0,
      goalEventIds = listOf("wear_us-confirmed", "wear_pending-confirmed_goal"),
    )
    prefs.edit()
      .putString(
        WatchEventQueue.contextPreferenceKey,
        contextJson(JSONArray(listOf(confirmingMatch)), activeMatchId = "m1"),
      )
      .apply()

    val match = WatchEventQueue(context).readContext()?.match
    assertNotNull(match)
    // One unconfirmed our goal plus one unconfirmed opponent goal are overlaid.
    assertEquals(2, match!!.ourScore)
    assertEquals(1, match.theirScore)
    assertEquals(
      setOf("us-unconfirmed", "them-unconfirmed"),
      prefs.getStringSet(WatchEventQueue.optimisticGoalIdsPreferenceKey, emptySet()),
    )
    assertNull(prefs.getString("us-confirmed", null))
    assertNotNull(prefs.getString("pending-confirmed", null))
    assertNotNull(prefs.getString("them-unconfirmed", null))
  }

  @Test
  fun `readContext supports a legacy single match and overlays its goals`() {
    val legacy = matchJson("legacy", ourScore = 0, theirScore = 0)
    prefs.edit()
      .putString(
        WatchEventQueue.contextPreferenceKey,
        contextJson(JSONArray(), activeMatchId = "legacy", legacyMatch = legacy),
      )
      .putStringSet(WatchEventQueue.optimisticGoalIdsPreferenceKey, setOf("legacy-goal"))
      .putString("legacy-goal", JSONObject().put("matchId", "legacy").put("side", "us").toString())
      .apply()

    val match = WatchEventQueue(context).readContext()?.match
    assertEquals("legacy", match?.id)
    assertEquals(1, match?.ourScore)
  }

  @Test
  fun `queueEvent records optimistic goals and publishes their payload`() {
    val published = mutableListOf<Pair<String, String>>()
    val queue = WatchEventQueue(context, { id, raw, _ -> published.add(id to raw) }, { 10_000L })
    val id = queue.queueEvent(
      matchId = "m1",
      kind = "goal",
      side = "us",
      recordedAt = "2026-10-26T09:30:00.000Z",
      actorPlayerId = "p1",
    )
    assertNotNull(id)
    assertEquals(1, queue.pendingCount())
    assertEquals(1, published.size)
    assertEquals(id, published[0].first)
    assertTrue(published[0].second.contains("\"kind\":\"goal\""))
    assertEquals(
      setOf(id),
      prefs.getStringSet(WatchEventQueue.optimisticGoalIdsPreferenceKey, emptySet()),
    )
  }

  @Test
  fun `readContext parses practice sessions and stores practice attendance events`() {
    val attendance = JSONArray(listOf(
      JSONObject().put("playerId", "p1").put("playerName", "Alex")
        .put("jerseyNumber", "8").put("status", JSONObject.NULL),
    ))
    val drills = JSONArray(listOf(
      JSONObject().put("id", "d1").put("name", "Gates and turns").put("notes", "Use both feet.")
        .put("skillLabels", JSONArray(listOf("First touch", "Ball control"))),
    ))
    val practice = JSONObject().put("sessions", JSONArray(listOf(
      JSONObject()
        .put("id", "pr1")
        .put("date", "2026-10-26")
        .put("time", "17:30")
        .put("title", "Touch and turn")
        .put("drills", drills)
        .put("attendance", attendance),
      JSONObject().put("id", "").put("date", "2026-10-27"),
    )))
    val raw = JSONObject()
      .put("version", 4)
      .put("today", "2026-10-26")
      .put("teamName", "Northstar")
      .put("matches", JSONArray())
      .put("practice", practice)
      .toString()
    prefs.edit().putString(WatchEventQueue.contextPreferenceKey, raw).apply()

    val queue = WatchEventQueue(context)
    val parsed = queue.readContext()!!
    assertEquals("2026-10-26", parsed.today)
    assertEquals(listOf("pr1"), parsed.practice.map { it.id })
    val session = parsed.practice[0]
    assertEquals("Touch and turn", session.title)
    assertEquals("2026-10-26", session.date)
    assertEquals("17:30", session.time)
    assertEquals("Gates and turns", session.drills[0].name)
    assertEquals(listOf("First touch", "Ball control"), session.drills[0].skillLabels)
    assertEquals("Use both feet.", session.drills[0].notes)
    assertNull(session.attendance[0].status)

    queue.selectPractice("pr1")
    assertEquals("pr1", queue.getSelectedPracticeId())
    queue.updateLocalPracticeAttendance("pr1", "p1", "present")
    assertEquals("present", queue.readContext()!!.practice[0].attendance[0].status)
    queue.selectPractice(null)
    assertNull(queue.getSelectedPracticeId())

    val id = queue.queueEvent(
      matchId = "pr1",
      kind = "practice-attendance",
      recordedAt = "2026-10-26T17:30:00.000Z",
      practiceId = "pr1",
      playerId = "p1",
      attendanceStatus = "present",
    )
    assertNotNull(id)
    val stored = JSONObject(prefs.getString(id, null)!!)
    assertEquals("practice-attendance", stored.getString("kind"))
    assertEquals("pr1", stored.getString("practiceId"))
    assertEquals("p1", stored.getString("playerId"))
    assertEquals("present", stored.getString("attendanceStatus"))
  }

  private class FakePublisher(
    private val succeed: Boolean = true,
  ) : WatchEventPublisher {
    val published = mutableListOf<Published>()
    override fun publish(id: String, rawEvent: String, onSuccess: () -> Unit) {
      published.add(Published(id, rawEvent, onSuccess))
      if (succeed) onSuccess()
    }
  }

  private data class Published(val id: String, val rawEvent: String, val success: () -> Unit)

  @Test
  fun `retryPendingEvents skips published ids and marks successful retries as published`() {
    prefs.edit()
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("e1", "published", "e2"))
      .putStringSet(WatchEventQueue.publishedIdsPreferenceKey, setOf("published"))
      .putString("e1", "{\"id\":\"e1\"}")
      .putString("published", "{\"id\":\"published\"}")
      .putString("e2", "{\"id\":\"e2\"}")
      .apply()
    var now = 100_000L
    val publisher = FakePublisher()
    val queue = WatchEventQueue(context, publisher, { now })
    now += 15_000L

    queue.retryPendingEvents()
    assertEquals(listOf("e1", "e2"), publisher.published.map { it.id })
    assertEquals(
      setOf("published", "e1", "e2"),
      prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()),
    )

    publisher.published.clear()
    now += 15_000L
    queue.retryPendingEvents()
    assertTrue(publisher.published.isEmpty())
    assertEquals(3, queue.pendingCount())
  }

  @Test
  fun `failed event publishing is left unpublished for the next retry`() {
    prefs.edit()
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("e1"))
      .putString("e1", "{\"id\":\"e1\"}")
      .apply()
    var now = 100_000L
    val failing = FakePublisher(succeed = false)
    val queue = WatchEventQueue(context, failing, { now })
    now += 15_000L
    queue.retryPendingEvents()
    assertEquals(listOf("e1"), failing.published.map { it.id })
    assertEquals(emptySet<String>(), prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()))

    // The retry backoff prevents an immediate second publish.
    failing.published.clear()
    queue.retryPendingEvents()
    assertTrue(failing.published.isEmpty())

    now += 15_000L
    val succeeding = FakePublisher()
    WatchEventQueue(context, succeeding, { now }).let {
      now += 15_000L
      it.retryPendingEvents()
    }
    assertEquals(listOf("e1"), succeeding.published.map { it.id })
    assertEquals(setOf("e1"), prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()))
  }

  @Test
  fun `publish success does not mark an event that was already removed from pending`() {
    prefs.edit()
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("e1"))
      .putString("e1", "{\"id\":\"e1\"}")
      .apply()
    var publishedIds = emptySet<String>()
    val queue = WatchEventQueue(
      context,
      { _, _, onSuccess ->
        queueEventCapture = onSuccess
      },
      { 100_000L },
    )
    queue.queueEvent(matchId = "m1", kind = "clock", recordedAt = "2026-10-26T09:30:00.000Z")
    val queuedId = prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet())!!
      .first { it != "e1" }
    prefs.edit().putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("e1")).apply()
    queueEventCapture!!()
    publishedIds = prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()).orEmpty()
    assertTrue(queuedId !in publishedIds)
  }

  private var queueEventCapture: (() -> Unit)? = null
}
