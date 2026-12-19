package com.pitchcontrol.app

import android.app.Dialog
import android.content.Context
import android.graphics.Rect
import android.graphics.drawable.InsetDrawable
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.time.Duration
import java.time.Instant
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowDialog
import org.robolectric.shadows.ShadowSystemClock

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w192dp-h192dp-round-320dpi")
class WatchActivityTest {
  private lateinit var app: android.app.Application
  private lateinit var prefs: android.content.SharedPreferences

  @Before
  fun setUp() {
    app = RuntimeEnvironment.getApplication()
    prefs = app.getSharedPreferences(WatchEventQueue.storeName, Context.MODE_PRIVATE)
    prefs.edit().clear().apply()
    ShadowDialog.reset()
  }

  private fun player(id: String, name: String, onField: Boolean = true) = JSONObject()
    .put("id", id)
    .put("name", name)
    .put("isOnField", onField)
    .put("isGoalkeeper", false)

  private fun matchJson(
    id: String = "m1",
    gameNumber: Int = 4,
    opponentName: String = "Riverside",
    date: String = "2026-10-26",
    time: String = "09:30",
    status: String = "first-half",
    ourScore: Int = 2,
    theirScore: Int = 1,
    elapsedSeconds: Int = 42,
    clockStartedAt: String? = null,
    isInProgress: Boolean = true,
    players: List<Pair<String, String>> = listOf("p1" to "Alex", "p2" to "Jordan"),
  ) = JSONObject()
    .put("id", id)
    .put("gameNumber", gameNumber)
    .put("opponentName", opponentName)
    .put("opponentAbbreviation", "RIV")
    .put("teamSide", "home")
    .put("date", date)
    .put("time", time)
    .put("status", status)
    .put("ourScore", ourScore)
    .put("theirScore", theirScore)
    .put("elapsedSeconds", elapsedSeconds)
    .put("clockStartedAt", clockStartedAt ?: JSONObject.NULL)
    .put("clockPauseReason", JSONObject.NULL)
    .put("isInProgress", isInProgress)
    .put("players", JSONArray(players.map { player(it.first, it.second) }))
    .put("opponentRoster", JSONArray())

  private fun layoutJson(
    screenMode: String = "round",
    buttonStyles: JSONObject = JSONObject(),
  ) = JSONObject()
    .put("screenMode", screenMode)
    .put("sectionOrder", JSONArray(listOf(
      "match", "scoreboard", "clock", "match-controls", "us-actions",
      "them-actions", "quick-actions", "sync-status", "button-mapping",
    )))
    .put("hiddenSections", JSONArray())
    .put("actionOrder", JSONObject()
      .put("us", JSONArray(listOf("goal", "shot", "save", "tackle")))
      .put("them", JSONArray(listOf("goal", "shot", "save", "tackle"))))
    .put("buttonStyles", buttonStyles)

  private fun practiceJson(
    id: String = "pr1",
    title: String = "Touch and turn",
    date: String = "2026-10-26",
    time: String = "17:30",
    drills: List<Pair<String, String>> = listOf("d1" to "Gates and turns"),
    attendance: List<Triple<String, String, String?>> = listOf(
      Triple("p1", "Alex", "present"),
      Triple("p2", "Jordan", null),
    ),
  ) = JSONObject()
    .put("id", id)
    .put("date", date)
    .put("time", time)
    .put("title", title)
    .put("drills", JSONArray(drills.map { (drillId, name) ->
      JSONObject()
        .put("id", drillId)
        .put("name", name)
        .put("notes", "Use both feet.")
        .put("skillLabels", JSONArray(listOf("First touch", "Ball control")))
    }))
    .put("attendance", JSONArray(attendance.map { (playerId, playerName, status) ->
      JSONObject()
        .put("playerId", playerId)
        .put("playerName", playerName)
        .put("jerseyNumber", "8")
        .put("status", status ?: JSONObject.NULL)
    }))

  private fun seedContext(
    layout: JSONObject = layoutJson(),
    matches: List<JSONObject> = listOf(matchJson()),
    activeMatchId: String = "m1",
    scoreboardLabelMode: String = "us-them",
    practice: JSONObject? = null,
    today: String = "2026-10-26",
  ) {
    val json = JSONObject()
      .put("version", 4)
      .put("today", today)
      .put("teamName", "Northstar")
      .put("teamAbbreviation", "NSC")
      .put("scoreboardLabelMode", scoreboardLabelMode)
      .put("ourScoreSide", "right")
      .put("activeMatchId", activeMatchId)
      .put("matches", JSONArray(matches))
      .put("match", matches.firstOrNull { it.getString("id") == activeMatchId })
      .put("wearableLayout", layout)
      .put("players", JSONArray(listOf(player("p1", "Alex"), player("p2", "Jordan"))))
    if (practice != null) json.put("practice", practice)
    prefs.edit().putString(WatchEventQueue.contextPreferenceKey, json.toString()).apply()
  }

  private fun launch(): WatchActivity {
    val activity = Robolectric.buildActivity(WatchActivity::class.java).setup().get()
    shadowOf(Looper.getMainLooper()).idle()
    return activity
  }

  private fun allViews(root: View): List<View> {
    val views = mutableListOf<View>()
    fun walk(view: View) {
      views.add(view)
      if (view is ViewGroup) {
        for (index in 0 until view.childCount) walk(view.getChildAt(index))
      }
    }
    walk(root)
    return views
  }

  private fun rootViews(activity: WatchActivity): List<View> =
    allViews(activity.window.decorView)

  private fun findText(views: List<View>, text: String): TextView? =
    views.filterIsInstance<TextView>().firstOrNull { it.text.toString() == text }

  private fun findTag(views: List<View>, tag: String): TextView? =
    views.filterIsInstance<TextView>().firstOrNull { it.tag == tag }

  private fun findDesc(
    views: List<View>,
    desc: String,
    predicate: (View) -> Boolean = { true },
  ): View? = views.firstOrNull {
    it.contentDescription?.toString() == desc && predicate(it)
  }

  private fun dialogViews(): List<View> {
    val dialog = ShadowDialog.getLatestDialog()
    assertNotNull("Expected a watch dialog to be shown", dialog)
    return allViews(dialog.window!!.decorView)
  }

  private fun click(view: View?) {
    assertNotNull(view)
    view!!.performClick()
    shadowOf(Looper.getMainLooper()).idle()
  }

  @Test
  fun `round face renders labels and positions its controls with the round geometry`() {
    seedContext()
    val activity = launch()
    val views = rootViews(activity)

    for (tag in listOf("us_goal", "us_shot", "us_save", "us_tackle", "them_goal", "them_shot", "them_save", "them_tackle")) {
      assertNotNull("Round face shows $tag", findTag(views, tag))
    }
    assertNull("Card is not a watch event button", findTag(views, "us_card"))
    assertNull(findTag(views, "them_card"))
    assertNull("Round face has no old opponent arc name", findText(views, "Riverside"))

    assertEquals("Sub", findDesc(views, "Substitute players")!!.let { (it as TextView).text.toString() })
    val usSelector = findDesc(views, "Choose match") { it is TextView && it.text == "US ▾" }
    assertNotNull(usSelector)
    assertNotNull(findDesc(views, "Choose match") { it is TextView && it.text == "THEM ▾" })

    // Width is 384px (192dp at 2x density), so the round face diameter is 176dp.
    val contentWidth = 384
    val faceDiameterDp = 176
    val substitution = findDesc(views, "Substitute players")!!
    val substitutionParams = substitution.layoutParams as FrameLayout.LayoutParams
    assertEquals(contentWidth * 38 / 100, substitutionParams.width)
    assertEquals(contentWidth * 31 / 100, substitutionParams.leftMargin)
    assertEquals(-6, substitutionParams.topMargin)
    assertEquals(52, substitutionParams.height)

    assertEquals(28, usSelector!!.layoutParams.height)

    val usColumn = findTag(views, "us_goal")!!.parent as LinearLayout
    val themColumn = findTag(views, "them_goal")!!.parent as LinearLayout
    val usParams = usColumn.layoutParams as FrameLayout.LayoutParams
    val themParams = themColumn.layoutParams as FrameLayout.LayoutParams
    assertEquals((contentWidth * 0.55f).toInt(), usParams.width)
    assertEquals(contentWidth * 52 / 100, usParams.leftMargin)
    assertEquals(faceDiameterDp * 14 / 100 * 2, usParams.topMargin)
    assertEquals((contentWidth * 0.55f).toInt(), themParams.width)
    assertEquals(-26, themParams.leftMargin)
    assertEquals(faceDiameterDp * 14 / 100 * 2, themParams.topMargin)
  }

  @Test
  fun `round action buttons use their configured text size and keep the row hit target`() {
    val styles = JSONObject()
      .put("us_goal", JSONObject().put("size", "compact"))
      .put("us_shot", JSONObject().put("size", "standard"))
      .put("us_save", JSONObject().put("size", "large"))
    seedContext(layout = layoutJson(buttonStyles = styles))
    val views = rootViews(launch())

    val goal = findTag(views, "us_goal")!!
    val shot = findTag(views, "us_shot")!!
    val save = findTag(views, "us_save")!!
    assertEquals(18f, goal.textSize)
    assertEquals(20f, shot.textSize)
    assertEquals(22f, save.textSize)

    fun verticalInsets(button: TextView): Pair<Int, Int> {
      val background = button.background
      assertTrue("Round button background is an inset drawable", background is InsetDrawable)
      val padding = Rect()
      background.getPadding(padding)
      return padding.top to padding.bottom
    }
    assertEquals(8 to 8, verticalInsets(goal))
    assertEquals(4 to 4, verticalInsets(shot))
    assertEquals(0 to 0, verticalInsets(save))
    // All three buttons keep the full 24dp round-face row hit target.
    assertEquals(48, goal.layoutParams.height)
    assertEquals(48, shot.layoutParams.height)
    assertEquals(48, save.layoutParams.height)
    verticalInsets(goal).let { (top, bottom) ->
      assertTrue("Compact visible background is smaller than the hit target", top + bottom > 0)
      assertTrue(48 - top - bottom > 0)
    }
  }

  @Test
  fun `scroll layout shows the scroll actions and phone-selected match header`() {
    val styles = JSONObject().put("match_picker", JSONObject().put("shape", "pill").put("size", "large"))
    seedContext(layout = layoutJson(screenMode = "scroll", buttonStyles = styles))
    val views = rootViews(launch())

    val substitution = findText(views, "↔ Sub")
    assertNotNull("Scroll layout shows the substitution action", substitution)
    assertEquals("KEY PASS", findTag(views, "quick_good-pass")!!.text.toString())
    assertEquals("FOUL", findTag(views, "quick_foul")!!.text.toString())
    assertEquals("INT.", findTag(views, "quick_interception")!!.text.toString())
    assertNull(findDesc(views, "Choose match"))
    assertNull(findTag(views, "us_card"))
    assertNotNull(findText(views, "QUICK EVENTS"))
    assertEquals("Game 4 · Riverside · 2026-10-26", findText(views, "Game 4 · Riverside · 2026-10-26")!!.text.toString())
    assertNotNull(findText(views, "1st Half"))
    assertNotNull(findText(views, "00:42"))
  }

  @Test
  fun `preference changes refresh the screen and switch the watch layout`() {
    seedContext()
    val activity = launch()
    assertNotNull(findTag(rootViews(activity), "us_goal"))

    val updatedMatch = matchJson(opponentName = "Lakeside", ourScore = 5)
    val updatedContext = JSONObject()
      .put("version", 3)
      .put("teamName", "Northstar")
      .put("teamAbbreviation", "NSC")
      .put("scoreboardLabelMode", "us-them")
      .put("ourScoreSide", "right")
      .put("activeMatchId", "m1")
      .put("matches", JSONArray(listOf(updatedMatch)))
      .put("match", updatedMatch)
      .put("wearableLayout", layoutJson(screenMode = "scroll"))
      .put("players", JSONArray(listOf(player("p1", "Alex"), player("p2", "Jordan"))))
    prefs.edit().putString(WatchEventQueue.contextPreferenceKey, updatedContext.toString()).apply()
    shadowOf(Looper.getMainLooper()).idle()

    val views = rootViews(activity)
    assertEquals("Round face is replaced after the layout preference changes", "↔ Sub", findText(views, "↔ Sub")?.text?.toString())
    assertNotNull(findText(views, "Lakeside"))
    assertNotNull(findText(views, "5  :  1"))
  }

  @Test
  fun `clock uses millisecond precision and refreshes at the next second boundary`() {
    val now = System.currentTimeMillis()
    val startedAt = Instant.ofEpochMilli(now - 900).toString()
    seedContext(matches = listOf(matchJson(
      elapsedSeconds = 0,
      clockStartedAt = startedAt,
    )))
    val activity = launch()
    val views = rootViews(activity)

    // 900ms of running time must not count as a whole second.
    assertNotNull(findText(views, "00:00"))
    val nextTask = shadowOf(Looper.getMainLooper()).nextScheduledTaskTime.toMillis()
    val remainingMs = nextTask - android.os.SystemClock.uptimeMillis()
    assertTrue("Watch refresh waits for the next second boundary: remaining=$remainingMs next=$nextTask", remainingMs in 1..1000)

    val waitMs = remainingMs.coerceAtLeast(1) + 20
    Thread.sleep(waitMs)
    shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(waitMs))
    shadowOf(Looper.getMainLooper()).idle()
    assertNotNull(
      "Clock texts after tick: ${rootViews(activity).filterIsInstance<TextView>().map { it.text.toString() }}",
      findText(rootViews(activity), "00:01"),
    )
  }

  @Test
  fun `match picker formats match choices and queues a match selection event`() {
    val first = matchJson(id = "m1", time = "09:30", status = "scheduled", isInProgress = false)
    val second = matchJson(
      id = "m2",
      gameNumber = 0,
      opponentName = "Lakeside",
      date = "2026-10-27",
      time = "",
      status = "scheduled",
      isInProgress = false,
    )
    seedContext(matches = listOf(first, second))
    val activity = launch()
    val selector = findDesc(rootViews(activity), "Choose match") { it is TextView && it.text == "US ▾" }
    click(selector)

    var options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertTrue(options.contains("Today"))
    assertTrue(options.contains("Game 4 · Riverside\n2026-10-26 · 09:30 · Scheduled"))
    assertFalse("Other days are left out of the default picker",
      options.any { it.contains("Lakeside") })
    assertFalse("Practice entries only appear when the phone sends practice sessions",
      options.any { it.startsWith("Practice · ") })
    assertTrue(options.contains("Other days…"))

    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Other days…" })
    options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    val otherMatch = "Lakeside\n2026-10-27 · Scheduled"
    assertTrue("Blank match times are omitted from picker details", options.contains(otherMatch))
    click(dialogViews().filterIsInstance<TextView>().first { it.text == otherMatch })
    val pendingIds = prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet()).orEmpty()
    val payload = pendingIds.map { prefs.getString(it, null) }.filterNotNull()
      .map { JSONObject(it) }
      .firstOrNull { it.optString("kind") == "match-selection" }
    assertNotNull(payload)
    assertEquals("m2", payload!!.getString("matchId"))
  }

  @Test
  fun `round side chooser uses two equal-weight team buttons`() {
    seedContext()
    val activity = launch()
    click(findTag(rootViews(activity), "quick_foul"))

    val views = dialogViews()
    val ourTeam = findDesc(views, "Our team")!!
    val otherTeam = findDesc(views, "Other team")!!
    assertEquals("US", (ourTeam as TextView).text.toString())
    assertEquals("THEM", (otherTeam as TextView).text.toString())
    val ourParams = ourTeam.layoutParams as LinearLayout.LayoutParams
    val theirParams = otherTeam.layoutParams as LinearLayout.LayoutParams
    assertEquals(0, ourParams.width)
    assertEquals(1f, ourParams.weight)
    assertEquals(0, theirParams.width)
    assertEquals(1f, theirParams.weight)
    assertEquals(10, theirParams.marginStart)
  }

  @Test
  fun `round choice dialogs use two columns and scroll dialogs use one`() {
    seedContext()
    val roundActivity = launch()
    click(findTag(rootViews(roundActivity), "quick_good-pass"))
    val roundRows = dialogViews().filterIsInstance<LinearLayout>()
      .filter { row -> row.childCount > 0 && row.getChildAt(0) is TextView }
    val roundPlayerRow = roundRows.first { row ->
      (0 until row.childCount).any { index ->
        val child = row.getChildAt(index) as? TextView
        child?.text?.toString() == "Alex"
      }
    }
    assertEquals("Round key-pass players fill two columns", 2, roundPlayerRow.childCount)
    assertTrue((roundPlayerRow.getChildAt(0).layoutParams as LinearLayout.LayoutParams).weight == 1f)
    ShadowDialog.reset()

    prefs.edit().remove(WatchEventQueue.contextPreferenceKey).apply()
    seedContext(layout = layoutJson(screenMode = "scroll"))
    val scrollActivity = launch()
    click(findTag(rootViews(scrollActivity), "quick_good-pass"))
    val scrollRows = dialogViews().filterIsInstance<LinearLayout>()
      .filter { row -> row.childCount > 0 && row.getChildAt(0) is TextView }
    val scrollPlayerRow = scrollRows.first { row ->
      (0 until row.childCount).any { index ->
        val child = row.getChildAt(index) as? TextView
        child?.text?.toString() == "Alex"
      }
    }
    assertEquals("Scroll key-pass players use one column", 1, scrollPlayerRow.childCount)
  }

  @Test
  fun `KEY PASS queues a good-pass event after choosing two players`() {
    seedContext(layout = layoutJson(screenMode = "scroll"))
    val activity = launch()
    assertEquals("KEY PASS", findTag(rootViews(activity), "quick_good-pass")!!.text.toString())
    click(findTag(rootViews(activity), "quick_good-pass"))
    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Alex" })
    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Jordan" })

    val pendingIds = prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet()).orEmpty()
    val events = pendingIds.mapNotNull { id -> prefs.getString(id, null)?.let { JSONObject(it) } }
    val pass = events.firstOrNull { it.optString("kind") == "good-pass" }
    assertNotNull(pass)
    assertEquals("p1", pass!!.getString("fromPlayerId"))
    assertEquals("p2", pass.getString("toPlayerId"))
  }

  @Test
  fun `live match picker hides practice sessions so goal controls stay active`() {
    seedContext(
      layout = layoutJson(screenMode = "scroll"),
      matches = listOf(
        matchJson(status = "first-half", isInProgress = true),
        matchJson(
          id = "m2", gameNumber = 0, opponentName = "Lakeside", date = "2026-10-20",
          time = "", status = "scheduled", isInProgress = false,
        ),
      ),
      practice = JSONObject().put("sessions", JSONArray(listOf(
        practiceJson(),
        practiceJson(id = "pr2", title = "Old session", date = "2026-10-20"),
      ))),
    )
    val activity = launch()
    click(findText(rootViews(activity), "Game 4 · Riverside · 2026-10-26"))
    var options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertTrue("The live picker shows the live match: $options",
      options.contains("Game 4 · Riverside\n2026-10-26 · 09:30 · In progress"))
    assertTrue("The live picker title marks the live match", options.contains("Today · Live match"))
    assertFalse("Practice sessions are hidden during a live match: $options",
      options.any { it.startsWith("Practice · ") })
    assertTrue(options.contains("Other days…"))

    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Other days…" })
    options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertFalse("Other days does not offer practices during a live match: $options",
      options.any { it.contains("Practice") })
    assertTrue("Other days lists only the other match: $options",
      options.contains("Lakeside\n2026-10-20 · Scheduled"))

    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Lakeside\n2026-10-20 · Scheduled" })
    assertNotNull("Goal controls stay on screen", findTag(rootViews(activity), "us_goal"))
    assertNull("The watch does not open a practice screen", findText(rootViews(activity), "PRACTICE"))
  }

  @Test
  fun `today picker keeps older practices and matches under Other days`() {
    seedContext(
      layout = layoutJson(screenMode = "scroll"),
      matches = listOf(
        matchJson(status = "scheduled", isInProgress = false),
        matchJson(
          id = "m2", gameNumber = 0, opponentName = "Lakeside", date = "2026-10-20",
          time = "", status = "scheduled", isInProgress = false,
        ),
      ),
      practice = JSONObject().put("sessions", JSONArray(listOf(
        practiceJson(id = "pr1", title = "Today session", date = "2026-10-26"),
        practiceJson(id = "pr2", title = "Old session", date = "2026-10-20"),
      ))),
    )
    val activity = launch()
    click(findText(rootViews(activity), "Game 4 · Riverside · 2026-10-26"))
    var options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    val todayPractice = "Practice · Today session\n2026-10-26 · 17:30 · 1 drill"
    val todayMatch = "Game 4 · Riverside\n2026-10-26 · 09:30 · Scheduled"
    assertTrue("The default picker title is Today", options.contains("Today"))
    assertTrue("Today's practice is listed: $options", options.contains(todayPractice))
    assertTrue("Today's match is listed: $options", options.contains(todayMatch))
    assertTrue("Today's practice comes before today's match",
      options.indexOf(todayPractice) < options.indexOf(todayMatch))
    assertFalse("Older practices stay out of the default list: $options",
      options.any { it.contains("Old session") })
    assertFalse("Older matches stay out of the default list: $options",
      options.any { it.contains("Lakeside") })
    assertTrue(options.contains("Other days…"))

    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Other days…" })
    options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertTrue(options.contains("Other days"))
    assertTrue(options.contains("Practices · 1"))
    assertTrue(options.contains("Matches · 1"))
    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Practices · 1" })
    options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertTrue(options.contains("Other days · Practices"))
    val oldPractice = "Practice · Old session\n2026-10-20 · 17:30 · 1 drill"
    assertTrue("Other days lists the older practice: $options", options.contains(oldPractice))
    click(dialogViews().filterIsInstance<TextView>().first { it.text == oldPractice })
    val views = rootViews(activity)
    assertNotNull(findText(views, "PRACTICE"))
    assertNotNull(findText(views, "Old session"))
  }

  @Test
  fun `practice-only context opens the today picker from the match button`() {
    seedContext(
      layout = layoutJson(screenMode = "scroll"),
      matches = emptyList(),
      activeMatchId = "",
      practice = JSONObject().put("sessions", JSONArray(listOf(practiceJson()))),
    )
    val activity = launch()
    val pickerButton = findText(rootViews(activity), "Choose a match")
    assertNotNull("Practice-only context keeps the picker button enabled", pickerButton)
    click(pickerButton)
    val options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertTrue(options.contains("Today"))
    assertTrue(options.contains("Practice · Touch and turn\n2026-10-26 · 17:30 · 1 drill"))
  }

  @Test
  fun `match picker lists practice sessions and queues practice attendance`() {
    seedContext(
      layout = layoutJson(screenMode = "scroll"),
      matches = listOf(matchJson(status = "scheduled", isInProgress = false)),
      practice = JSONObject().put("sessions", JSONArray(listOf(practiceJson()))),
    )
    val activity = launch()
    click(findText(rootViews(activity), "Game 4 · Riverside · 2026-10-26"))
    val practiceOption = "Practice · Touch and turn\n2026-10-26 · 17:30 · 1 drill"
    val todayMatch = "Game 4 · Riverside\n2026-10-26 · 09:30 · Scheduled"
    val options = dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
    assertTrue("Practice sessions are listed before matches: $options", options.contains(practiceOption))
    assertTrue(options.indexOf(practiceOption) < options.indexOf(todayMatch))
    assertFalse("Other days is hidden when everything is today", options.contains("Other days…"))
    click(dialogViews().filterIsInstance<TextView>().first { it.text == practiceOption })

    val views = rootViews(activity)
    assertNotNull("Practice screen shows its heading", findText(views, "PRACTICE"))
    assertNotNull(findText(views, "Touch and turn"))
    assertNotNull(findText(views, "2026-10-26 · 17:30"))
    assertNotNull(findText(views, "1. Gates and turns"))
    assertNotNull(findText(views, "First touch · Ball control"))
    assertNotNull(findText(views, "Use both feet."))
    assertNotNull(findText(views, "#8 Alex · Present"))
    assertNotNull(findText(views, "#8 Jordan · Not marked"))

    click(findTag(views, "practice_drill_d1"))
    assertTrue(dialogViews().filterIsInstance<TextView>().map { it.text.toString() }
      .contains("Skills: First touch · Ball control"))
    ShadowDialog.reset()

    click(findTag(rootViews(activity), "practice_player_p2"))
    click(dialogViews().filterIsInstance<TextView>().first { it.text == "Absent" })
    val pendingIds = prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet()).orEmpty()
    val event = pendingIds.mapNotNull { id -> prefs.getString(id, null)?.let { JSONObject(it) } }
      .firstOrNull { it.optString("kind") == "practice-attendance" }
    assertNotNull("Choosing attendance queues a practice event", event)
    assertEquals("pr1", event!!.getString("practiceId"))
    assertEquals("p2", event.getString("playerId"))
    assertEquals("absent", event.getString("attendanceStatus"))
    assertNotNull(findText(rootViews(activity), "#8 Jordan · Absent"))

    click(findTag(rootViews(activity), "practice_back"))
    assertNotNull("Back to match restores the match controls", findTag(rootViews(activity), "us_goal"))
  }

  @Test
  fun `mapped watch buttons cannot record a card action`() {
    val field = WatchActivity::class.java.getDeclaredField("mappedButtonActions")
    field.isAccessible = true
    @Suppress("UNCHECKED_CAST")
    val actions = field.get(launch()) as List<Pair<String, String>>
    assertFalse(actions.any { it.first == "event:card" })
    assertTrue(actions.any { it.first == "key-pass" })
  }
}

