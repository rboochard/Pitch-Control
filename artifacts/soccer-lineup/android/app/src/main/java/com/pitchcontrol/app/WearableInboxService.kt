package com.pitchcontrol.app

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService
import org.json.JSONObject
import android.content.Intent

private const val MAX_EVENT_BYTES = 16 * 1024
private const val MAX_PENDING_EVENTS = 1000
private const val MAX_PENDING_BYTES = 4 * 1024 * 1024
private val EVENT_ID_PATTERN = Regex("[A-Za-z0-9_-]{1,100}")
private val VALID_EVENT_KINDS = setOf(
  "goal", "shot", "save", "tackle", "card", "good-pass", "foul",
  "interception", "substitution", "clock", "match-selection",
)

class WearableInboxService : WearableListenerService() {
  @Synchronized
  override fun onDataChanged(events: DataEventBuffer) {
    val preferences = getSharedPreferences("pitch_control_wear_sync", MODE_PRIVATE)
    val eventIds = preferences.getStringSet("pending_events", emptySet())?.toMutableSet()
      ?: mutableSetOf()
    var pendingBytes = eventIds.sumOf { id ->
      preferences.getString(id, null)?.toByteArray(Charsets.UTF_8)?.size ?: 0
    }
    val editor = preferences.edit()
    var inboxChanged = false

    try {
      for (event in events) {
        val path = event.dataItem.uri.path ?: continue
        when {
          event.type == DataEvent.TYPE_CHANGED && path.startsWith("/pitch-control/events/") -> {
            val eventId = path.removePrefix("/pitch-control/events/").takeIf { it.isNotBlank() }
              ?: continue
            if (!EVENT_ID_PATTERN.matches(eventId)) continue
            val payload = DataMapItem.fromDataItem(event.dataItem)
              .dataMap.getString("payload")
              ?: continue
            val payloadBytes = payload.toByteArray(Charsets.UTF_8).size
            if (payloadBytes > MAX_EVENT_BYTES || !isValidEventPayload(payload, eventId)) continue
            val oldBytes = preferences.getString(eventId, null)
              ?.toByteArray(Charsets.UTF_8)?.size ?: 0
            val newBytes = pendingBytes - oldBytes + payloadBytes
            if (
              eventId !in eventIds &&
              (eventIds.size >= MAX_PENDING_EVENTS || newBytes > MAX_PENDING_BYTES)
            ) continue
            editor.putString(eventId, payload)
            pendingBytes = newBytes
            eventIds.add(eventId)
            inboxChanged = true
          }
          event.type == DataEvent.TYPE_DELETED && path.startsWith("/pitch-control/events/") -> {
            val eventId = path.removePrefix("/pitch-control/events/").takeIf { it.isNotBlank() }
              ?: continue
            if (!EVENT_ID_PATTERN.matches(eventId)) continue
            val oldBytes = preferences.getString(eventId, null)
              ?.toByteArray(Charsets.UTF_8)?.size ?: 0
            editor.remove(eventId)
            pendingBytes = (pendingBytes - oldBytes).coerceAtLeast(0)
            eventIds.remove(eventId)
            inboxChanged = true
          }
        }
      }
    } finally {
      editor.putStringSet("pending_events", eventIds).apply()
      if (inboxChanged) {
        sendBroadcast(Intent(PitchControlWearBridge.ACTION_INBOX_CHANGED).setPackage(packageName))
      }
      events.release()
    }
  }

  private fun isValidEventPayload(payload: String, eventId: String): Boolean =
    runCatching {
      val event = JSONObject(payload)
      event.optString("id") == eventId &&
        event.optString("matchId").isNotBlank() &&
        event.optString("matchId").length <= 100 &&
        event.optString("kind") in VALID_EVENT_KINDS &&
        event.optString("recordedAt").isNotBlank()
    }.getOrDefault(false)
}
