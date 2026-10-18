package com.pitchcontrol.app

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService

class WearableInboxService : WearableListenerService() {
  override fun onDataChanged(events: DataEventBuffer) {
    val preferences = getSharedPreferences("pitch_control_wear_sync", MODE_PRIVATE)
    val eventIds = preferences.getStringSet("pending_events", emptySet())?.toMutableSet()
      ?: mutableSetOf()

    try {
      for (event in events) {
        val path = event.dataItem.uri.path ?: continue
        when {
          event.type == DataEvent.TYPE_CHANGED && path.startsWith("/pitch-control/events/") -> {
            val eventId = path.removePrefix("/pitch-control/events/").takeIf { it.isNotBlank() }
              ?: continue
            val payload = DataMapItem.fromDataItem(event.dataItem)
              .dataMap.getString("payload")
              ?: continue
            preferences.edit().putString(eventId, payload).apply()
            eventIds.add(eventId)
          }
          event.type == DataEvent.TYPE_DELETED && path.startsWith("/pitch-control/events/") -> {
            val eventId = path.removePrefix("/pitch-control/events/").takeIf { it.isNotBlank() }
              ?: continue
            preferences.edit().remove(eventId).apply()
            eventIds.remove(eventId)
          }
        }
      }
    } finally {
      preferences.edit().putStringSet("pending_events", eventIds).apply()
      events.release()
    }
  }
}
