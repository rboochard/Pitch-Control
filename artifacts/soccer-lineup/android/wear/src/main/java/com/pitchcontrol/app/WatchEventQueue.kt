package com.pitchcontrol.app

import android.content.Context
import android.os.SystemClock
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

private const val WATCH_STORE = "pitch_control_watch"
private const val CONTEXT_KEY = "match_context"
private const val SELECTED_MATCH_KEY = "selected_match_id"
private const val SELECTED_PRACTICE_KEY = "selected_practice_id"
private const val PENDING_IDS_KEY = "pending_event_ids"
private const val PUBLISHED_IDS_KEY = "published_event_ids"
private const val OPTIMISTIC_GOAL_IDS_KEY = "optimistic_goal_event_ids"
private const val CONTEXT_PATH = "/pitch-control/context"
private const val EVENTS_PATH = "/pitch-control/events/"
private const val MAX_CONTEXT_BYTES = 256 * 1024
private const val MAX_EVENT_BYTES = 16 * 1024
private const val MAX_PENDING_EVENTS = 1000
private const val MAX_PENDING_BYTES = 4 * 1024 * 1024

data class WatchPlayer(
  val id: String,
  val name: String,
  val isOnField: Boolean,
  val isGoalkeeper: Boolean,
)

data class WatchMatch(
  val id: String,
  val gameNumber: Int,
  val opponentName: String,
  val opponentAbbreviation: String,
  val teamSide: String,
  val date: String,
  val time: String,
  val status: String,
  val ourScore: Int,
  val theirScore: Int,
  val elapsedSeconds: Int,
  val clockStartedAt: String?,
  val clockPauseReason: String?,
  val isInProgress: Boolean,
  val currentKeeperId: String?,
  val opponentRoster: List<String>,
  val syncedGoalEventIds: Set<String>,
  val periodFormat: String,
  val players: List<WatchPlayer>,
)

data class WatchPracticeDrill(
  val id: String,
  val name: String,
  val skillLabels: List<String>,
  val notes: String,
)

data class WatchPracticeAttendance(
  val playerId: String,
  val playerName: String,
  val jerseyNumber: String,
  val status: String?,
)

data class WatchPracticeSession(
  val id: String,
  val date: String,
  val time: String,
  val title: String,
  val drills: List<WatchPracticeDrill>,
  val attendance: List<WatchPracticeAttendance>,
)

data class WatchContext(
  val teamName: String,
  val match: WatchMatch?,
  val players: List<WatchPlayer>,
  val matches: List<WatchMatch>,
  val teamAbbreviation: String = "",
  val scoreboardLabelMode: String = "home-away",
  val ourScoreSide: String = "right",
  val layout: WatchLayout = DEFAULT_WATCH_LAYOUT,
  val practice: List<WatchPracticeSession> = emptyList(),
  val today: String = "",
)

data class WatchButtonStyle(
  val shape: String = "rounded",
  val size: String = "standard",
)

data class WatchLayout(
  val sectionOrder: List<String> = listOf(
    "match",
    "scoreboard",
    "clock",
    "match-controls",
    "us-actions",
    "them-actions",
    "quick-actions",
    "sync-status",
    "button-mapping",
  ),
  val hiddenSections: Set<String> = emptySet(),
  val actionOrder: Map<String, List<String>> = mapOf(
    "us" to listOf("goal", "shot", "save", "tackle"),
    "them" to listOf("goal", "shot", "save", "tackle"),
  ),
  val buttonStyles: Map<String, WatchButtonStyle> = emptyMap(),
  val screenMode: String = "round",
) {
  fun styleFor(buttonId: String): WatchButtonStyle =
    buttonStyles[buttonId] ?: WatchButtonStyle()
}

val DEFAULT_WATCH_LAYOUT = WatchLayout()

internal fun interface WatchEventPublisher {
  fun publish(id: String, rawEvent: String, onSuccess: () -> Unit)
}

private class WearWatchEventPublisher(context: Context) : WatchEventPublisher {
  private val appContext = context.applicationContext

  override fun publish(id: String, rawEvent: String, onSuccess: () -> Unit) {
    val request = PutDataMapRequest.create("$EVENTS_PATH$id").apply {
      dataMap.putString("payload", rawEvent)
    }.asPutDataRequest().setUrgent()
    Wearable.getDataClient(appContext).putDataItem(request)
      .addOnSuccessListener { onSuccess() }
      .addOnFailureListener {
        // Leave the ID unmarked so the retry loop can try it again after its backoff.
      }
  }
}

class WatchEventQueue internal constructor(
  context: Context,
  private val publisher: WatchEventPublisher,
  private val clock: () -> Long,
) {
  constructor(context: Context) : this(
    context,
    WearWatchEventPublisher(context),
    { SystemClock.elapsedRealtime() },
  )

  private val appContext = context.applicationContext
  private val preferences = appContext.getSharedPreferences(WATCH_STORE, Context.MODE_PRIVATE)
  private var lastRetryAtElapsedMs = clock()

  private fun nullableString(json: JSONObject, key: String): String? =
    (json.opt(key) as? String)?.takeIf(String::isNotBlank)

  private fun parsePlayers(playersJson: JSONArray?): List<WatchPlayer> =
    playersJson?.let { array ->
      (0 until array.length()).mapNotNull { index ->
        val item = array.optJSONObject(index) ?: return@mapNotNull null
        val id = item.optString("id").takeIf(String::isNotBlank) ?: return@mapNotNull null
        WatchPlayer(
          id = id,
          name = item.optString("name", "Player"),
          isOnField = item.optBoolean("isOnField"),
          isGoalkeeper = item.optBoolean("isGoalkeeper"),
        )
      }
    } ?: emptyList()

  private fun parseMatch(item: JSONObject, fallbackPlayers: List<WatchPlayer>): WatchMatch? {
    val id = item.optString("id").takeIf(String::isNotBlank) ?: return null
    val playersJson = item.optJSONArray("players")
    val players = if (playersJson != null) parsePlayers(playersJson) else fallbackPlayers
    val opponentsJson = item.optJSONArray("opponentRoster") ?: JSONArray()
    val syncedGoalEventIds = item.optJSONArray("goalEventIds")?.let { array ->
      (0 until array.length()).mapNotNull { index ->
        array.optString(index).takeIf(String::isNotBlank)
      }.toSet()
    } ?: emptySet()
    return WatchMatch(
      id = id,
      gameNumber = item.optInt("gameNumber"),
      opponentName = item.optString("opponentName", "Opponent"),
      opponentAbbreviation = item.optString("opponentAbbreviation"),
      teamSide = item.optString("teamSide", "home").takeIf { it == "away" } ?: "home",
      date = item.optString("date"),
      time = item.optString("time"),
      status = item.optString("status", "scheduled"),
      ourScore = item.optInt("ourScore"),
      theirScore = item.optInt("theirScore"),
      elapsedSeconds = item.optInt("elapsedSeconds"),
      clockStartedAt = nullableString(item, "clockStartedAt"),
      clockPauseReason = nullableString(item, "clockPauseReason"),
      isInProgress = item.optBoolean("isInProgress"),
      currentKeeperId = nullableString(item, "currentKeeperId"),
      opponentRoster = (0 until opponentsJson.length()).mapNotNull { index ->
        opponentsJson.optString(index).takeIf(String::isNotBlank)
      },
      syncedGoalEventIds = syncedGoalEventIds,
      periodFormat = item.optString("periodFormat", "halves"),
      players = players,
    )
  }

  private fun applyPendingGoalOverlays(matches: List<WatchMatch>): List<WatchMatch> {
    val optimisticIds = preferences.getStringSet(OPTIMISTIC_GOAL_IDS_KEY, emptySet())
      ?.toMutableSet() ?: mutableSetOf()
    if (optimisticIds.isEmpty()) return matches

    val pendingIds = preferences.getStringSet(PENDING_IDS_KEY, emptySet()) ?: emptySet()
    val confirmed = mutableSetOf<String>()
    val removePayloads = mutableSetOf<String>()
    val ourDeltas = mutableMapOf<String, Int>()
    val theirDeltas = mutableMapOf<String, Int>()

    optimisticIds.forEach { eventId ->
      val rawEvent = preferences.getString(eventId, null)
      if (rawEvent == null) {
        confirmed.add(eventId)
        return@forEach
      }
      val event = runCatching { JSONObject(rawEvent) }.getOrNull() ?: return@forEach
      val matchId = event.optString("matchId").takeIf(String::isNotBlank) ?: return@forEach
      val match = matches.firstOrNull { it.id == matchId } ?: return@forEach
      val side = event.optString("side")
      val phoneGoalId = when (side) {
        "them" -> "wear_${eventId}_goal"
        "us" -> "wear_$eventId"
        else -> return@forEach
      }

      if (phoneGoalId in match.syncedGoalEventIds) {
        confirmed.add(eventId)
        if (eventId !in pendingIds) removePayloads.add(eventId)
      } else if (side == "them") {
        theirDeltas[matchId] = (theirDeltas[matchId] ?: 0) + 1
      } else {
        ourDeltas[matchId] = (ourDeltas[matchId] ?: 0) + 1
      }
    }

    if (confirmed.isNotEmpty() || removePayloads.isNotEmpty()) {
      optimisticIds.removeAll(confirmed)
      val editor = preferences.edit().putStringSet(OPTIMISTIC_GOAL_IDS_KEY, optimisticIds)
      removePayloads.forEach(editor::remove)
      editor.apply()
    }

    return matches.map { match ->
      val ourDelta = ourDeltas[match.id] ?: 0
      val theirDelta = theirDeltas[match.id] ?: 0
      if (ourDelta == 0 && theirDelta == 0) match
      else match.copy(
        ourScore = match.ourScore + ourDelta,
        theirScore = match.theirScore + theirDelta,
      )
    }
  }

  private fun parseLayout(json: JSONObject?): WatchLayout {
    if (json == null) return DEFAULT_WATCH_LAYOUT
    val validSections = setOf(
      "match",
      "scoreboard",
      "clock",
      "match-controls",
      "us-actions",
      "them-actions",
      "quick-actions",
      "sync-status",
      "button-mapping",
    )
    val validActions = setOf("goal", "shot", "save", "tackle")
    val defaultSections = DEFAULT_WATCH_LAYOUT.sectionOrder
    val savedSections = json.optJSONArray("sectionOrder")?.let { array ->
      (0 until array.length()).mapNotNull { index ->
        array.optString(index).takeIf { it in validSections }
      }
    }.orEmpty()
    val sectionOrder = (savedSections + defaultSections).distinct()
    val hiddenSections = json.optJSONArray("hiddenSections")?.let { array ->
      (0 until array.length()).mapNotNull { index ->
        array.optString(index).takeIf { it == "sync-status" || it == "button-mapping" }
      }.toSet()
    }.orEmpty()
    val actionOrder = listOf("us", "them").associateWith { side ->
      val saved = json.optJSONObject("actionOrder")?.optJSONArray(side)?.let { array ->
        (0 until array.length()).mapNotNull { index ->
          array.optString(index).takeIf { it in validActions }
        }
      }.orEmpty()
      (saved + validActionsInDefaultOrder).distinct()
    }
    val buttonStyles = mutableMapOf<String, WatchButtonStyle>()
    json.optJSONObject("buttonStyles")?.let { styles ->
      val styleIds = listOf("match_picker", "clock_toggle", "button_mapping") +
        listOf("us", "them").flatMap { side ->
          validActionsInDefaultOrder.map { kind -> "${side}_${kind}" }
        }
      for (id in styleIds) {
        val rawStyle = styles.optJSONObject(id) ?: continue
        val shape = rawStyle.optString("shape").takeIf {
          it in setOf("rounded", "pill", "square")
        } ?: "rounded"
        val size = rawStyle.optString("size").takeIf {
          it in setOf("compact", "standard", "large")
        } ?: "standard"
        buttonStyles[id] = WatchButtonStyle(shape, size)
      }
    }
    val screenMode = json.optString("screenMode", "round")
      .takeIf { it == "round" || it == "scroll" } ?: "round"
    return WatchLayout(sectionOrder, hiddenSections, actionOrder, buttonStyles, screenMode)
  }

   private val validActionsInDefaultOrder = listOf("goal", "shot", "save", "tackle")

  private fun parsePracticeSessions(json: JSONObject?): List<WatchPracticeSession> {
    val array = json?.optJSONArray("sessions") ?: return emptyList()
    return (0 until array.length()).mapNotNull { index ->
      val item = array.optJSONObject(index) ?: return@mapNotNull null
      val id = item.optString("id").takeIf(String::isNotBlank) ?: return@mapNotNull null
      val drillsJson = item.optJSONArray("drills") ?: JSONArray()
      val drills = (0 until drillsJson.length()).mapNotNull { drillIndex ->
        val drill = drillsJson.optJSONObject(drillIndex) ?: return@mapNotNull null
        val drillId = drill.optString("id").takeIf(String::isNotBlank) ?: return@mapNotNull null
        val name = drill.optString("name").takeIf(String::isNotBlank) ?: return@mapNotNull null
        val labelsJson = drill.optJSONArray("skillLabels") ?: JSONArray()
        WatchPracticeDrill(
          id = drillId,
          name = name,
          skillLabels = (0 until labelsJson.length()).mapNotNull { labelIndex ->
            labelsJson.optString(labelIndex).takeIf(String::isNotBlank)
          },
          notes = drill.optString("notes"),
        )
      }
      val attendanceJson = item.optJSONArray("attendance") ?: JSONArray()
      val attendance = (0 until attendanceJson.length()).mapNotNull { entryIndex ->
        val entry = attendanceJson.optJSONObject(entryIndex) ?: return@mapNotNull null
        val playerId = entry.optString("playerId").takeIf(String::isNotBlank) ?: return@mapNotNull null
        WatchPracticeAttendance(
          playerId = playerId,
          playerName = entry.optString("playerName", "Player"),
          jerseyNumber = entry.optString("jerseyNumber"),
          status = entry.optString("status").takeIf { it in setOf("present", "absent", "excused") },
        )
      }
      WatchPracticeSession(
        id = id,
        date = item.optString("date"),
        time = item.optString("time"),
        title = item.optString("title", "Practice").takeIf(String::isNotBlank) ?: "Practice",
        drills = drills,
        attendance = attendance,
      )
    }
  }

  fun readContext(): WatchContext? {
    val raw = preferences.getString(CONTEXT_KEY, null) ?: return null
    if (raw.toByteArray(Charsets.UTF_8).size > MAX_CONTEXT_BYTES) return null
    return try {
      val root = JSONObject(raw)
      val defaultPlayers = parsePlayers(root.optJSONArray("players"))
      val matchesJson = root.optJSONArray("matches")
      val syncedMatches = matchesJson?.let { array ->
        (0 until array.length()).mapNotNull { index ->
          array.optJSONObject(index)?.let { parseMatch(it, defaultPlayers) }
        }
      }.orEmpty()
      val legacyMatch = root.optJSONObject("match")?.let { parseMatch(it, defaultPlayers) }
      val matches = applyPendingGoalOverlays(syncedMatches.ifEmpty { listOfNotNull(legacyMatch) })
      val savedSelection = preferences.getString(SELECTED_MATCH_KEY, null)
      val phoneSelection = root.optString("activeMatchId").takeIf {
        it.isNotBlank() && it != "null"
      }
      // The phone owns the shared active match. A watch-local selection is
      // retained only until phone context arrives, then updated to match it.
      val match = matches.firstOrNull { it.id == phoneSelection }
        ?: matches.firstOrNull { it.id == savedSelection }
        ?: matches.firstOrNull()
      match?.let {
        if (savedSelection != it.id) {
          preferences.edit().putString(SELECTED_MATCH_KEY, it.id).apply()
        }
      }
      WatchContext(
        teamName = root.optString("teamName", "Our Team"),
        match = match,
        players = match?.players ?: defaultPlayers,
        matches = matches,
        teamAbbreviation = root.optString("teamAbbreviation"),
        scoreboardLabelMode = root.optString("scoreboardLabelMode", "home-away")
          .takeIf { it in setOf("home-away", "us-them", "abbreviation") } ?: "home-away",
        ourScoreSide = root.optString("ourScoreSide", "right")
          .takeIf { it == "left" || it == "right" } ?: "right",
        layout = parseLayout(root.optJSONObject("wearableLayout")),
        practice = parsePracticeSessions(root.optJSONObject("practice")),
        today = root.optString("today").takeIf(String::isNotBlank) ?: LocalDate.now().toString(),
      )
    } catch (_: Exception) {
      null
    }
  }

  fun selectMatch(matchId: String) {
    if (matchId.isNotBlank()) {
      preferences.edit().putString(SELECTED_MATCH_KEY, matchId).apply()
    }
  }

  fun getSelectedPracticeId(): String? =
    preferences.getString(SELECTED_PRACTICE_KEY, null)?.takeIf(String::isNotBlank)

  fun selectPractice(practiceId: String?) {
    val editor = preferences.edit()
    if (practiceId.isNullOrBlank()) {
      editor.remove(SELECTED_PRACTICE_KEY)
    } else {
      editor.putString(SELECTED_PRACTICE_KEY, practiceId)
    }
    editor.apply()
  }

  fun updateLocalPracticeAttendance(practiceId: String, playerId: String, status: String) {
    val raw = preferences.getString(CONTEXT_KEY, null) ?: return
    if (raw.toByteArray(Charsets.UTF_8).size > MAX_CONTEXT_BYTES) return
    try {
      val root = JSONObject(raw)
      val sessions = root.optJSONObject("practice")?.optJSONArray("sessions") ?: return
      var updated = false
      for (index in 0 until sessions.length()) {
        val session = sessions.optJSONObject(index) ?: continue
        if (session.optString("id") != practiceId) continue
        val attendance = session.optJSONArray("attendance") ?: continue
        for (entryIndex in 0 until attendance.length()) {
          val entry = attendance.optJSONObject(entryIndex) ?: continue
          if (entry.optString("playerId") == playerId) {
            entry.put("status", status)
            updated = true
          }
        }
      }
      if (updated) {
        preferences.edit().putString(CONTEXT_KEY, root.toString()).apply()
      }
    } catch (_: Exception) {
      // Keep the queued event even if the cached practice context is malformed.
    }
  }

  fun getButtonAction(keyCode: Int): String? =
    preferences.getString("button_action_$keyCode", null)

  fun setButtonAction(keyCode: Int, action: String?) {
    val editor = preferences.edit()
    if (action.isNullOrBlank()) {
      editor.remove("button_action_$keyCode")
    } else {
      editor.putString("button_action_$keyCode", action)
    }
    editor.apply()
  }

  fun retryPendingEvents() {
    val now = clock()
    if (now - lastRetryAtElapsedMs < 15_000L) return
    val publishedIds = preferences.getStringSet(PUBLISHED_IDS_KEY, emptySet())?.toSet().orEmpty()
    val retryIds = preferences.getStringSet(PENDING_IDS_KEY, emptySet())
      ?.filterNot { it in publishedIds }
      ?.take(MAX_PENDING_EVENTS)
      .orEmpty()
    if (retryIds.isEmpty()) return
    lastRetryAtElapsedMs = now

    var attemptedBytes = 0
    retryIds.forEach { id ->
      val rawEvent = preferences.getString(id, null) ?: return@forEach
      val payloadBytes = rawEvent.toByteArray(Charsets.UTF_8).size
      if (
        payloadBytes > MAX_EVENT_BYTES ||
        attemptedBytes + payloadBytes > MAX_PENDING_BYTES
      ) return@forEach
      attemptedBytes += payloadBytes
      publishEvent(id, rawEvent)
    }
  }

  private fun publishEvent(id: String, rawEvent: String) {
    try {
      publisher.publish(id, rawEvent) {
        val currentPendingIds = preferences.getStringSet(PENDING_IDS_KEY, emptySet())
          ?.toMutableSet() ?: mutableSetOf()
        if (id in currentPendingIds) {
          val publishedIds = preferences.getStringSet(PUBLISHED_IDS_KEY, emptySet())
            ?.toMutableSet() ?: mutableSetOf()
          publishedIds.add(id)
          preferences.edit().putStringSet(PUBLISHED_IDS_KEY, publishedIds).apply()
        }
      }
    } catch (_: Exception) {
      // Keep the event locally; retryPendingEvents will try again while the app is open.
    }
  }

  fun pendingCount(): Int =
    preferences.getStringSet(PENDING_IDS_KEY, emptySet())?.size ?: 0

  fun updateLocalClock(
    running: Boolean,
    recordedAt: String,
    reason: String = "other",
    matchId: String? = null,
  ) {
    val raw = preferences.getString(CONTEXT_KEY, null) ?: return
    if (raw.toByteArray(Charsets.UTF_8).size > MAX_CONTEXT_BYTES) return
    try {
      val root = JSONObject(raw)
      val selectedId = matchId ?: preferences.getString(SELECTED_MATCH_KEY, null)
      var updated = false
      val matches = root.optJSONArray("matches")
      if (matches != null && !selectedId.isNullOrBlank()) {
        for (index in 0 until matches.length()) {
          val item = matches.optJSONObject(index) ?: continue
          if (item.optString("id") == selectedId) {
            updateClock(item, running, recordedAt, reason)
            updated = true
            break
          }
        }
      }
      val activeMatch = root.optJSONObject("match")
      if (activeMatch != null && (selectedId.isNullOrBlank() || activeMatch.optString("id") == selectedId)) {
        updateClock(activeMatch, running, recordedAt, reason)
        updated = true
      }
      if (updated) {
        root.put("matches", matches)
        root.put("match", activeMatch)
        preferences.edit().putString(CONTEXT_KEY, root.toString()).apply()
      }
    } catch (_: Exception) {
      // Keep the queued event even if the cached clock context is malformed.
    }
  }

  private fun updateClock(match: JSONObject, running: Boolean, recordedAt: String, reason: String) {
    if (running) {
      match.put("clockStartedAt", recordedAt)
      match.put("clockPauseReason", JSONObject.NULL)
    } else {
      val elapsed = match.optInt("elapsedSeconds")
      val startedAt = nullableString(match, "clockStartedAt")
      val eventSeconds = runCatching { Instant.parse(recordedAt).epochSecond }.getOrNull()
      val startSeconds = startedAt?.let {
        runCatching { Instant.parse(it).epochSecond }.getOrNull()
      }
      val additionalSeconds = if (eventSeconds != null && startSeconds != null) {
        maxOf(0L, eventSeconds - startSeconds).toInt()
      } else {
        0
      }
      match.put("elapsedSeconds", elapsed + additionalSeconds)
      match.put("clockStartedAt", JSONObject.NULL)
      match.put("clockPauseReason", reason)
    }
  }

  fun queueEvent(
    matchId: String,
    kind: String,
    side: String? = null,
    recordedAt: String,
    minute: Int? = null,
    actorPlayerId: String? = null,
    keeperPlayerId: String? = null,
    assisterPlayerId: String? = null,
    fromPlayerId: String? = null,
    toPlayerId: String? = null,
    assistType: String? = null,
    opponentPlayerName: String? = null,
    infractionType: String? = null,
    turnoverLostPlayerId: String? = null,
    playerOffId: String? = null,
    playerOnId: String? = null,
    outcome: String? = null,
    card: String? = null,
    cardRecipientType: String? = null,
    clockAction: String? = null,
    clockReason: String? = null,
    goalType: String? = null,
    saveType: String? = null,
    saveStances: List<String> = emptyList(),
    tackleType: String? = null,
    practiceId: String? = null,
    playerId: String? = null,
    attendanceStatus: String? = null,
  ): String? {
    val id = UUID.randomUUID().toString()
    val event = JSONObject()
      .put("id", id)
      .put("matchId", matchId)
      .put("kind", kind)
      .put("recordedAt", recordedAt)
    minute?.let { event.put("minute", it) }
    side?.let { event.put("side", it) }
    actorPlayerId?.let { event.put("actorPlayerId", it) }
    keeperPlayerId?.let { event.put("keeperPlayerId", it) }
    assisterPlayerId?.let { event.put("assisterPlayerId", it) }
    fromPlayerId?.let { event.put("fromPlayerId", it) }
    toPlayerId?.let { event.put("toPlayerId", it) }
    assistType?.let { event.put("assistType", it) }
    opponentPlayerName?.let { event.put("opponentPlayerName", it) }
    infractionType?.let { event.put("infractionType", it) }
    turnoverLostPlayerId?.let { event.put("turnoverLostPlayerId", it) }
    playerOffId?.let { event.put("playerOffId", it) }
    playerOnId?.let { event.put("playerOnId", it) }
    outcome?.let { event.put("outcome", it) }
    card?.let { event.put("card", it) }
    cardRecipientType?.let { event.put("cardRecipientType", it) }
    clockAction?.let { event.put("clockAction", it) }
    clockReason?.let { event.put("clockReason", it) }
    goalType?.let { event.put("goalType", it) }
    saveType?.let { event.put("saveType", it) }
    if (saveStances.isNotEmpty()) {
      event.put("saveStances", JSONArray(saveStances))
    }
    tackleType?.let { event.put("tackleType", it) }
    practiceId?.let { event.put("practiceId", it) }
    playerId?.let { event.put("playerId", it) }
    attendanceStatus?.let { event.put("attendanceStatus", it) }

    val rawEvent = event.toString()
    val pendingIds = preferences.getStringSet(PENDING_IDS_KEY, emptySet())?.toMutableSet()
      ?: mutableSetOf()
    val payloadBytes = rawEvent.toByteArray(Charsets.UTF_8).size
    val existingBytes = pendingIds.sumOf { pendingId ->
      preferences.getString(pendingId, null)?.toByteArray(Charsets.UTF_8)?.size ?: 0
    }
    if (
      payloadBytes > MAX_EVENT_BYTES ||
      pendingIds.size >= MAX_PENDING_EVENTS ||
      existingBytes + payloadBytes > MAX_PENDING_BYTES
    ) return null
    pendingIds.add(id)
    val editor = preferences.edit()
      .putString(id, rawEvent)
      .putStringSet(PENDING_IDS_KEY, pendingIds)
    if ((kind == "goal" || (kind == "shot" && outcome == "goal")) && side in listOf("us", "them")) {
      val optimisticIds = preferences.getStringSet(OPTIMISTIC_GOAL_IDS_KEY, emptySet())
        ?.toMutableSet() ?: mutableSetOf()
      optimisticIds.add(id)
      editor.putStringSet(OPTIMISTIC_GOAL_IDS_KEY, optimisticIds)
    }
    editor.apply()

    publishEvent(id, rawEvent)
    return id
  }

  companion object {
    const val contextPath = CONTEXT_PATH
    const val eventsPathPrefix = EVENTS_PATH
    const val storeName = WATCH_STORE
    const val contextPreferenceKey = CONTEXT_KEY
    const val pendingIdsPreferenceKey = PENDING_IDS_KEY
    const val publishedIdsPreferenceKey = PUBLISHED_IDS_KEY
    const val optimisticGoalIdsPreferenceKey = OPTIMISTIC_GOAL_IDS_KEY
  }
}
