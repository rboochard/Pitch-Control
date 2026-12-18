package com.pitchcontrol.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class WearBridgeInboxTest {
  private lateinit var context: Context
  private lateinit var inbox: WearBridgeInbox
  private lateinit var prefs: android.content.SharedPreferences

  @Before
  fun setUp() {
    context = RuntimeEnvironment.getApplication()
    prefs = context.getSharedPreferences(WearBridgeInbox.PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().clear().apply()
    inbox = WearBridgeInbox.open(context)
  }

  private fun event(id: String, recordedAt: String, padding: Int = 0) = JSONObject()
    .put("id", id)
    .put("recordedAt", recordedAt)
    .put("padding", "x".repeat(padding))
    .toString()

  private fun storeEvents(events: List<Pair<String, String>>) {
    val editor = prefs.edit()
    editor.putStringSet("pending_events", events.map { it.first }.toSet())
    events.forEach { (id, payload) -> editor.putString(id, payload) }
    editor.apply()
  }

  @Test
  fun `pending events are sorted by recorded time and then id`() {
    storeEvents(listOf(
      "late" to event("late", "2026-10-26T10:00:00.000Z"),
      "b" to event("b", "2026-10-26T09:00:00.000Z"),
      "a" to event("a", "2026-10-26T09:00:00.000Z"),
    ))
    val parsed = JSONArray(inbox.pendingEventsJson())
    assertEquals(listOf("a", "b", "late"), (0 until parsed.length()).map { JSONObject(parsed.getString(it)).getString("id") })
  }

  @Test
  fun `pending event limit rejects the queue without deleting saved events`() {
    storeEvents((1..1001).map { "e$it" to event("e$it", "2026-10-26T09:00:00.000Z") })
    val error = assertThrows(WearBridgeRejection::class.java) { inbox.pendingEventsJson() }
    assertEquals("WEAR_INBOX_TOO_LARGE", error.code)
    assertTrue(error.text.contains("safe item limit"))
    assertEquals(1001, prefs.getStringSet("pending_events", emptySet())?.size)
  }

  @Test
  fun `invalid pending event id rejects the queue`() {
    storeEvents(listOf("../bad" to event("bad", "2026-10-26T09:00:00.000Z")))
    val error = assertThrows(WearBridgeRejection::class.java) { inbox.pendingEventsJson() }
    assertEquals("WEAR_INBOX_TOO_LARGE", error.code)
    assertTrue(error.text.contains("safe item limit"))
  }

  @Test
  fun `oversized single event and oversized total queue are rejected`() {
    storeEvents(listOf("big" to "x".repeat(16 * 1024 + 1)))
    val single = assertThrows(WearBridgeRejection::class.java) { inbox.pendingEventsJson() }
    assertEquals("WEAR_INBOX_TOO_LARGE", single.code)
    assertTrue(single.text.contains("safe data limit"))

    val many = (1..300).map { "e$it" to event("e$it", "2026-10-26T09:00:00.000Z", padding = 15 * 1024) }
    storeEvents(many)
    val total = assertThrows(WearBridgeRejection::class.java) { inbox.pendingEventsJson() }
    assertEquals("WEAR_INBOX_TOO_LARGE", total.code)
    assertTrue(total.text.contains("safe data limit"))
  }

  @Test
  fun `acknowledgement validates event ids and clears saved event data`() {
    assertNotNull(inbox.validationError("../outside"))
    assertNull(inbox.validationError("event_1"))

    storeEvents(listOf("event_1" to event("event_1", "2026-10-26T09:00:00.000Z")))
    assertTrue(inbox.isTracked("event_1"))
    assertEquals(1, inbox.completeAcknowledgement("event_1", 1, wasTrackedLocally = true))
    assertFalse(inbox.isTracked("event_1"))
    assertNull(prefs.getString("event_1", null))
  }

  @Test
  fun `a missing watch copy fails only when it was tracked locally`() {
    storeEvents(listOf("tracked" to event("tracked", "2026-10-26T09:00:00.000Z")))
    val error = assertThrows(WearBridgeRejection::class.java) {
      inbox.completeAcknowledgement("tracked", 0, wasTrackedLocally = true)
    }
    assertEquals("WEAR_ACK_NOT_FOUND", error.code)
    assertEquals("Android found no matching watch event to remove.", error.text)
    assertTrue(inbox.isTracked("tracked"))

    assertEquals(0, inbox.completeAcknowledgement("not-tracked", 0, wasTrackedLocally = false))
    assertNull(inbox.validationError("not-tracked"))
  }

  @Test
  fun `event deletion uses the literal data layer path and filter`() {
    assertEquals(
      "wear://*/pitch-control/events/event_1",
      inbox.deletionUri("event_1").toString(),
    )
    assertEquals(com.google.android.gms.wearable.DataClient.FILTER_LITERAL, inbox.deletionFilter())
  }

  @Test
  fun `inbox receiver registers the bridge action with a non-exported receiver`() {
    var capturedAction: String? = null
    var capturedFlags: Int? = null
    var receiverRegistered = false
    val wrapper = object : ContextWrapper(context) {
      override fun registerReceiver(
        receiver: BroadcastReceiver?,
        filter: IntentFilter?,
        flags: Int,
      ): Intent? {
        capturedAction = filter?.actionsIterator()?.asSequence()?.firstOrNull()
        capturedFlags = flags
        receiverRegistered = true
        return null
      }
    }
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) = Unit
    }
    registerInboxReceiver(wrapper, receiver, PitchControlWearBridge.ACTION_INBOX_CHANGED)

    assertTrue(receiverRegistered)
    assertEquals("com.pitchcontrol.app.WEAR_INBOX_CHANGED", capturedAction)
    assertEquals(PitchControlWearBridge.ACTION_INBOX_CHANGED, capturedAction)
    assertEquals(Context.RECEIVER_NOT_EXPORTED, capturedFlags)
    assertEquals("wearableInboxChanged", PitchControlWearBridge.EVENT_INBOX_CHANGED)
  }
}
