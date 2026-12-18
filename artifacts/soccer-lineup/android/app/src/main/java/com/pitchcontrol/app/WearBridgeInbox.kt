package com.pitchcontrol.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.IntentFilter
import android.content.SharedPreferences
import android.net.Uri
import android.os.Build
import com.google.android.gms.wearable.DataClient
import org.json.JSONArray
import org.json.JSONObject

private const val WATCH_EVENTS_KEY = "pending_events"
private const val WATCH_EVENTS_PREFIX = "/pitch-control/events/"
private const val MAX_PENDING_EVENTS = 1000
private const val MAX_PENDING_BYTES = 4 * 1024 * 1024
private const val MAX_EVENT_BYTES = 16 * 1024
private val EVENT_ID_PATTERN = Regex("[A-Za-z0-9_-]{1,100}")

internal class WearBridgeRejection(val code: String, val text: String) : Exception(text)

internal class WearBridgeInbox(private val preferences: SharedPreferences) {
  fun validationError(eventId: String): String? =
    if (EVENT_ID_PATTERN.matches(eventId)) null else "Event ID is required."

  fun isTracked(eventId: String): Boolean =
    preferences.getStringSet(WATCH_EVENTS_KEY, emptySet())?.contains(eventId) == true

  fun deletionUri(eventId: String): Uri =
    Uri.parse("wear://*$WATCH_EVENTS_PREFIX$eventId")

  fun deletionFilter(): Int = DataClient.FILTER_LITERAL

  fun pendingEventsJson(): String {
    val events = JSONArray()
    val ids = preferences.getStringSet(WATCH_EVENTS_KEY, emptySet()).orEmpty()
    if (ids.size > MAX_PENDING_EVENTS || ids.any { !EVENT_ID_PATTERN.matches(it) }) {
      throw WearBridgeRejection(
        "WEAR_INBOX_TOO_LARGE",
        "The watch event queue exceeds the safe item limit; events remain saved.",
      )
    }
    var totalBytes = 0
    val payloads = mutableListOf<String>()
    for (eventId in ids) {
      val payload = preferences.getString(eventId, null) ?: continue
      val size = payload.toByteArray(Charsets.UTF_8).size
      if (size > MAX_EVENT_BYTES || totalBytes + size > MAX_PENDING_BYTES) {
        throw WearBridgeRejection(
          "WEAR_INBOX_TOO_LARGE",
          "The watch event queue exceeds the safe data limit; events remain saved.",
        )
      }
      totalBytes += size
      payloads.add(payload)
    }
    payloads.sortedWith(
      compareBy<String> { payload ->
        runCatching { JSONObject(payload).optString("recordedAt") }.getOrDefault("")
      }.thenBy { payload ->
        runCatching { JSONObject(payload).optString("id") }.getOrDefault("")
      },
    ).forEach { payload -> events.put(payload) }
    return events.toString()
  }

  fun completeAcknowledgement(
    eventId: String,
    deletedCount: Int,
    wasTrackedLocally: Boolean,
  ): Int {
    if (deletedCount == 0 && wasTrackedLocally) {
      throw WearBridgeRejection(
        "WEAR_ACK_NOT_FOUND",
        "Android found no matching watch event to remove.",
      )
    }
    val latestEventIds = preferences.getStringSet(WATCH_EVENTS_KEY, emptySet())
      ?.toMutableSet() ?: mutableSetOf()
    latestEventIds.remove(eventId)
    preferences.edit()
      .remove(eventId)
      .putStringSet(WATCH_EVENTS_KEY, latestEventIds)
      .apply()
    return deletedCount
  }

  companion object {
    const val PREFS_NAME = "pitch_control_wear_sync"

    fun open(context: Context): WearBridgeInbox =
      WearBridgeInbox(context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE))
  }
}

internal fun registerInboxReceiver(
  context: Context,
  receiver: BroadcastReceiver,
  action: String,
) {
  val filter = IntentFilter(action)
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
    context.registerReceiver(
      receiver,
      filter,
      Context.RECEIVER_NOT_EXPORTED,
    )
  } else {
    @Suppress("DEPRECATION")
    context.registerReceiver(receiver, filter)
  }
}
