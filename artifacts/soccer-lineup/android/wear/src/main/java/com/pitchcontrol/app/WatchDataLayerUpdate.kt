package com.pitchcontrol.app

import android.content.SharedPreferences

private const val MAX_CONTEXT_BYTES = 256 * 1024
private const val MAX_EVENT_ID_LENGTH = 100
private val EVENT_ID_PATTERN = Regex("[A-Za-z0-9_-]+")

internal class WatchDataLayerUpdate(private val preferences: SharedPreferences) {
  private val pendingIds = preferences.getStringSet(
    WatchEventQueue.pendingIdsPreferenceKey,
    emptySet(),
  )?.toMutableSet() ?: mutableSetOf()
  private val publishedIds = preferences.getStringSet(
    WatchEventQueue.publishedIdsPreferenceKey,
    emptySet(),
  )?.toMutableSet() ?: mutableSetOf()

  fun applyContextPayload(payload: String?) {
    if (payload != null && payload.toByteArray(Charsets.UTF_8).size <= MAX_CONTEXT_BYTES) {
      preferences.edit()
        .putString(WatchEventQueue.contextPreferenceKey, payload)
        .apply()
    }
  }

  fun applyEventDeletion(path: String) {
    if (!path.startsWith(WatchEventQueue.eventsPathPrefix)) return
    val eventId = path.removePrefix(WatchEventQueue.eventsPathPrefix)
    if (eventId.isBlank() || eventId.length > MAX_EVENT_ID_LENGTH ||
      !EVENT_ID_PATTERN.matches(eventId)
    ) return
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

  fun persist() {
    preferences.edit()
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, pendingIds)
      .putStringSet(WatchEventQueue.publishedIdsPreferenceKey, publishedIds)
      .apply()
  }
}
