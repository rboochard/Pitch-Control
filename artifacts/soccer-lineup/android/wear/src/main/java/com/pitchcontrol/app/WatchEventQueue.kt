package com.pitchcontrol.app

import android.content.Context
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.util.UUID

private const val WATCH_STORE = "pitch_control_watch"
private const val CONTEXT_KEY = "match_context"
private const val PENDING_IDS_KEY = "pending_event_ids"
private const val CONTEXT_PATH = "/pitch-control/context"
private const val EVENTS_PATH = "/pitch-control/events/"

data class WatchPlayer(
  val id: String,
  val name: String,
  val isOnField: Boolean,
  val isGoalkeeper: Boolean,
)

data class WatchMatch(
  val id: String,
  val opponentName: String,
  val status: String,
  val ourScore: Int,
  val theirScore: Int,
  val elapsedSeconds: Int,
  val clockStartedAt: String?,
  val clockPauseReason: String?,
  val isInProgress: Boolean,
  val currentKeeperId: String?,
  val opponentRoster: List<String>,
  val periodFormat: String,
)

data class WatchContext(
  val teamName: String,
  val match: WatchMatch?,
  val players: List<WatchPlayer>,
)

class WatchEventQueue(context: Context) {
  private val appContext = context.applicationContext
  private val preferences = appContext.getSharedPreferences(WATCH_STORE, Context.MODE_PRIVATE)

  private fun nullableString(json: JSONObject, key: String): String? =
    (json.opt(key) as? String)?.takeIf(String::isNotBlank)

  fun readContext(): WatchContext? {
    val raw = preferences.getString(CONTEXT_KEY, null) ?: return null
    return try {
      val root = JSONObject(raw)
      val matchJson = root.optJSONObject("match")
      val playersJson = root.optJSONArray("players") ?: JSONArray()
      val players = (0 until playersJson.length()).mapNotNull { index ->
        val item = playersJson.optJSONObject(index) ?: return@mapNotNull null
        val id = item.optString("id").takeIf(String::isNotBlank) ?: return@mapNotNull null
        WatchPlayer(
          id = id,
          name = item.optString("name", "Player"),
          isOnField = item.optBoolean("isOnField"),
          isGoalkeeper = item.optBoolean("isGoalkeeper"),
        )
      }
      val match = matchJson?.let {
        val opponentsJson = it.optJSONArray("opponentRoster") ?: JSONArray()
        WatchMatch(
          id = it.optString("id"),
          opponentName = it.optString("opponentName", "Opponent"),
          status = it.optString("status", "scheduled"),
          ourScore = it.optInt("ourScore"),
          theirScore = it.optInt("theirScore"),
          elapsedSeconds = it.optInt("elapsedSeconds"),
          clockStartedAt = nullableString(it, "clockStartedAt"),
          clockPauseReason = nullableString(it, "clockPauseReason"),
          isInProgress = it.optBoolean("isInProgress"),
          currentKeeperId = nullableString(it, "currentKeeperId"),
          opponentRoster = (0 until opponentsJson.length()).mapNotNull { index ->
            opponentsJson.optString(index).takeIf(String::isNotBlank)
          },
          periodFormat = it.optString("periodFormat", "halves"),
        )
      }
      WatchContext(
        teamName = root.optString("teamName", "Our Team"),
        match = match,
        players = players,
      )
    } catch (_: Exception) {
      null
    }
  }

  fun pendingCount(): Int =
    preferences.getStringSet(PENDING_IDS_KEY, emptySet())?.size ?: 0

  fun updateLocalClock(running: Boolean, recordedAt: String, reason: String = "other") {
    val raw = preferences.getString(CONTEXT_KEY, null) ?: return
    try {
      val root = JSONObject(raw)
      val match = root.optJSONObject("match") ?: return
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
      root.put("match", match)
      preferences.edit().putString(CONTEXT_KEY, root.toString()).apply()
    } catch (_: Exception) {
      // Keep the queued event even if the cached clock context is malformed.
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
    assistType: String? = null,
    opponentPlayerName: String? = null,
    outcome: String? = null,
    card: String? = null,
    cardRecipientType: String? = null,
    clockAction: String? = null,
    clockReason: String? = null,
    goalType: String? = null,
    saveType: String? = null,
    saveStances: List<String> = emptyList(),
    tackleType: String? = null,
  ): String {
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
    assistType?.let { event.put("assistType", it) }
    opponentPlayerName?.let { event.put("opponentPlayerName", it) }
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

    val rawEvent = event.toString()
    val pendingIds = preferences.getStringSet(PENDING_IDS_KEY, emptySet())?.toMutableSet()
      ?: mutableSetOf()
    pendingIds.add(id)
    preferences.edit()
      .putString(id, rawEvent)
      .putStringSet(PENDING_IDS_KEY, pendingIds)
      .apply()

    try {
      val request = PutDataMapRequest.create("$EVENTS_PATH$id").apply {
        dataMap.putString("payload", rawEvent)
      }.asPutDataRequest().setUrgent()
      Wearable.getDataClient(appContext).putDataItem(request)
    } catch (_: Exception) {
      // The event stays in local storage and Data Layer delivery can retry later.
    }
    return id
  }

  companion object {
    const val contextPath = CONTEXT_PATH
    const val eventsPathPrefix = EVENTS_PATH
    const val storeName = WATCH_STORE
    const val contextPreferenceKey = CONTEXT_KEY
    const val pendingIdsPreferenceKey = PENDING_IDS_KEY
  }
}
