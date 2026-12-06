package com.pitchcontrol.app

import android.net.Uri
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import org.json.JSONArray

private const val WATCH_PREFS = "pitch_control_wear_sync"
private const val WATCH_EVENTS_KEY = "pending_events"
private const val WATCH_CONTEXT_PATH = "/pitch-control/context"
private const val WATCH_EVENTS_PREFIX = "/pitch-control/events/"
private const val WATCH_PAYLOAD_KEY = "payload"
private const val MAX_CONTEXT_BYTES = 256 * 1024
private const val MAX_PENDING_EVENTS = 1000
private const val MAX_PENDING_BYTES = 4 * 1024 * 1024
private const val MAX_EVENT_BYTES = 16 * 1024
private val EVENT_ID_PATTERN = Regex("[A-Za-z0-9_-]{1,100}")

class PitchControlWearBridge(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  override fun getName() = "PitchControlWearBridge"

  @ReactMethod
  fun syncContext(json: String, promise: Promise) {
    if (json.toByteArray(Charsets.UTF_8).size > MAX_CONTEXT_BYTES) {
      promise.reject("WEAR_CONTEXT_TOO_LARGE", "Watch context exceeds the supported size.")
      return
    }
    try {
      val request = PutDataMapRequest.create(WATCH_CONTEXT_PATH).apply {
        dataMap.putString(WATCH_PAYLOAD_KEY, json)
      }.asPutDataRequest().setUrgent()

      Wearable.getDataClient(reactApplicationContext)
        .putDataItem(request)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("WEAR_CONTEXT_SYNC", error) }
    } catch (error: Exception) {
      promise.reject("WEAR_CONTEXT_SYNC", error)
    }
  }

  @ReactMethod
  fun getPendingEvents(promise: Promise) {
    try {
      val preferences = reactApplicationContext.getSharedPreferences(WATCH_PREFS, 0)
      val events = JSONArray()
      val ids = preferences.getStringSet(WATCH_EVENTS_KEY, emptySet())
        ?.filter(EVENT_ID_PATTERN::matches)
        ?.take(MAX_PENDING_EVENTS)
        .orEmpty()
      var totalBytes = 0
      ids
        .mapNotNull { eventId -> preferences.getString(eventId, null) }
        .filter { payload ->
          val size = payload.toByteArray(Charsets.UTF_8).size
          if (size > MAX_EVENT_BYTES || totalBytes + size > MAX_PENDING_BYTES) {
            false
          } else {
            totalBytes += size
            true
          }
        }
        .sortedWith(
          compareBy<String> { payload ->
            runCatching { org.json.JSONObject(payload).optString("recordedAt") }.getOrDefault("")
          }.thenBy { payload ->
            runCatching { org.json.JSONObject(payload).optString("id") }.getOrDefault("")
          },
        )
        ?.forEach { payload -> events.put(payload) }
      promise.resolve(events.toString())
    } catch (error: Exception) {
      promise.reject("WEAR_PENDING_EVENTS", error)
    }
  }

  @ReactMethod
  fun acknowledgeEvent(eventId: String, promise: Promise) {
    if (!EVENT_ID_PATTERN.matches(eventId)) {
      promise.reject("WEAR_ACK_INVALID", "Event ID is required.")
      return
    }
    val preferences = reactApplicationContext.getSharedPreferences(WATCH_PREFS, 0)
    val eventIds = preferences.getStringSet(WATCH_EVENTS_KEY, emptySet())?.toMutableSet()
      ?: mutableSetOf()
    val wasTrackedLocally = eventIds.contains(eventId)

    val eventPath = "$WATCH_EVENTS_PREFIX$eventId"
    Wearable.getDataClient(reactApplicationContext)
      .deleteDataItems(Uri.parse("wear://*$eventPath"), DataClient.FILTER_LITERAL)
      .addOnSuccessListener { result ->
        val deletedCount = result
        if (deletedCount == 0 && wasTrackedLocally) {
          promise.reject(
            "WEAR_ACK_NOT_FOUND",
            "Android found no matching watch event to remove.",
          )
          return@addOnSuccessListener
        }
        val latestEventIds = preferences.getStringSet(WATCH_EVENTS_KEY, emptySet())
          ?.toMutableSet() ?: mutableSetOf()
        latestEventIds.remove(eventId)
        preferences.edit()
          .remove(eventId)
          .putStringSet(WATCH_EVENTS_KEY, latestEventIds)
          .apply()
        promise.resolve(deletedCount)
      }
      .addOnFailureListener { error -> promise.reject("WEAR_ACK_FAILED", error) }
  }
}

class PitchControlWearPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(PitchControlWearBridge(context))

  override fun createViewManagers(
    context: ReactApplicationContext,
  ): List<ViewManager<*, *>> = emptyList()
}
