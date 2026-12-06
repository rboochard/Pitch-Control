package com.pitchcontrol.app

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService

private const val MAX_CONTEXT_BYTES = 256 * 1024
private const val MAX_EVENT_ID_LENGTH = 100
private val EVENT_ID_PATTERN = Regex("[A-Za-z0-9_-]+")

class WatchDataLayerService : WearableListenerService() {
  @Synchronized
  override fun onDataChanged(events: DataEventBuffer) {
    val preferences = getSharedPreferences(WatchEventQueue.storeName, MODE_PRIVATE)
    val pendingIds = preferences.getStringSet(
      WatchEventQueue.pendingIdsPreferenceKey,
      emptySet(),
    )?.toMutableSet() ?: mutableSetOf()
    val publishedIds = preferences.getStringSet(
      WatchEventQueue.publishedIdsPreferenceKey,
      emptySet(),
    )?.toMutableSet() ?: mutableSetOf()

    try {
      for (event in events) {
        val path = event.dataItem.uri.path ?: continue
        if (event.type == DataEvent.TYPE_CHANGED && path == WatchEventQueue.contextPath) {
          val payload = DataMapItem.fromDataItem(event.dataItem).dataMap.getString("payload")
          if (payload != null && payload.toByteArray(Charsets.UTF_8).size <= MAX_CONTEXT_BYTES) {
            preferences.edit()
              .putString(WatchEventQueue.contextPreferenceKey, payload)
              .apply()
          }
        } else if (
          event.type == DataEvent.TYPE_DELETED &&
          path.startsWith(WatchEventQueue.eventsPathPrefix)
        ) {
          val eventId = path.removePrefix(WatchEventQueue.eventsPathPrefix)
          if (eventId.isBlank() || eventId.length > MAX_EVENT_ID_LENGTH ||
            !EVENT_ID_PATTERN.matches(eventId)
          ) continue
          val optimisticGoalIds = preferences.getStringSet(
            WatchEventQueue.optimisticGoalIdsPreferenceKey,
            emptySet(),
          ) ?: emptySet()
          if (eventId !in optimisticGoalIds) {
            preferences.edit().remove(eventId).apply()
          }
          pendingIds.remove(eventId)
          publishedIds.remove(eventId)
        }
      }
    } finally {
      preferences.edit()
        .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, pendingIds)
        .putStringSet(WatchEventQueue.publishedIdsPreferenceKey, publishedIds)
        .apply()
      events.release()
    }
  }
}
