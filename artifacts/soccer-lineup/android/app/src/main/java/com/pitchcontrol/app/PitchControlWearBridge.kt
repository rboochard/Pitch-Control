package com.pitchcontrol.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable

private const val WATCH_CONTEXT_PATH = "/pitch-control/context"
private const val WATCH_PAYLOAD_KEY = "payload"
private const val MAX_CONTEXT_BYTES = 256 * 1024

class PitchControlWearBridge(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  private var inboxReceiverRegistered = false
  private val inboxReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      if (reactApplicationContext.hasActiveReactInstance()) {
        reactApplicationContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(EVENT_INBOX_CHANGED, null)
      }
    }
  }

  override fun getName() = "PitchControlWearBridge"

  override fun initialize() {
    super.initialize()
    registerInboxReceiver(reactApplicationContext, inboxReceiver, ACTION_INBOX_CHANGED)
    inboxReceiverRegistered = true
  }

  override fun invalidate() {
    if (inboxReceiverRegistered) {
      reactApplicationContext.unregisterReceiver(inboxReceiver)
      inboxReceiverRegistered = false
    }
    super.invalidate()
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by NativeEventEmitter.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by NativeEventEmitter.
  }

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
      promise.resolve(WearBridgeInbox.open(reactApplicationContext).pendingEventsJson())
    } catch (error: WearBridgeRejection) {
      promise.reject(error.code, error.text)
    } catch (error: Exception) {
      promise.reject("WEAR_PENDING_EVENTS", error)
    }
  }

  @ReactMethod
  fun acknowledgeEvent(eventId: String, promise: Promise) {
    val inbox = WearBridgeInbox.open(reactApplicationContext)
    val validationError = inbox.validationError(eventId)
    if (validationError != null) {
      promise.reject("WEAR_ACK_INVALID", validationError)
      return
    }
    val wasTrackedLocally = inbox.isTracked(eventId)

    Wearable.getDataClient(reactApplicationContext)
      .deleteDataItems(inbox.deletionUri(eventId), inbox.deletionFilter())
      .addOnSuccessListener { deletedCount ->
        try {
          promise.resolve(
            inbox.completeAcknowledgement(eventId, deletedCount, wasTrackedLocally),
          )
        } catch (error: WearBridgeRejection) {
          promise.reject(error.code, error.text)
        } catch (error: Exception) {
          promise.reject("WEAR_ACK_FAILED", error)
        }
      }
      .addOnFailureListener { error -> promise.reject("WEAR_ACK_FAILED", error) }
  }

  companion object {
    const val ACTION_INBOX_CHANGED = "com.pitchcontrol.app.WEAR_INBOX_CHANGED"
    const val EVENT_INBOX_CHANGED = "wearableInboxChanged"
  }
}

class PitchControlWearPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(PitchControlWearBridge(context))

  override fun createViewManagers(
    context: ReactApplicationContext,
  ): List<ViewManager<*, *>> = emptyList()
}
