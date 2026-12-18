package com.pitchcontrol.app

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService

class WatchDataLayerService : WearableListenerService() {
  @Synchronized
  override fun onDataChanged(events: DataEventBuffer) {
    val preferences = getSharedPreferences(WatchEventQueue.storeName, MODE_PRIVATE)
    val update = WatchDataLayerUpdate(preferences)

    try {
      for (event in events) {
        val path = event.dataItem.uri.path ?: continue
        if (event.type == DataEvent.TYPE_CHANGED && path == WatchEventQueue.contextPath) {
          val payload = DataMapItem.fromDataItem(event.dataItem).dataMap.getString("payload")
          update.applyContextPayload(payload)
        } else if (event.type == DataEvent.TYPE_DELETED) {
          update.applyEventDeletion(path)
        }
      }
    } finally {
      update.persist()
      events.release()
    }
  }
}
