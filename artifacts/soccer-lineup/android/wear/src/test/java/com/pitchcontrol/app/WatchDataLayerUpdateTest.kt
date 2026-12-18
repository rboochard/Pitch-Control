package com.pitchcontrol.app

import android.content.Context
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class WatchDataLayerUpdateTest {
  private lateinit var prefs: android.content.SharedPreferences

  @Before
  fun setUp() {
    prefs = RuntimeEnvironment.getApplication()
      .getSharedPreferences(WatchEventQueue.storeName, Context.MODE_PRIVATE)
    prefs.edit().clear().apply()
  }

  @Test
  fun `context payload is saved only within the size limit`() {
    val update = WatchDataLayerUpdate(prefs)
    update.applyContextPayload("{\"teamName\":\"Northstar\"}")
    assertEquals("{\"teamName\":\"Northstar\"}", prefs.getString(WatchEventQueue.contextPreferenceKey, null))

    val tooLarge = "x".repeat(256 * 1024 + 1)
    WatchDataLayerUpdate(prefs).applyContextPayload(tooLarge)
    assertEquals("{\"teamName\":\"Northstar\"}", prefs.getString(WatchEventQueue.contextPreferenceKey, null))

    WatchDataLayerUpdate(prefs).applyContextPayload(null)
    assertEquals("{\"teamName\":\"Northstar\"}", prefs.getString(WatchEventQueue.contextPreferenceKey, null))
  }

  @Test
  fun `deleting a watch event clears its payload and tracking ids`() {
    prefs.edit()
      .putString("e1", "{\"id\":\"e1\"}")
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("e1", "e2"))
      .putStringSet(WatchEventQueue.publishedIdsPreferenceKey, setOf("e1"))
      .apply()

    val update = WatchDataLayerUpdate(prefs)
    update.applyEventDeletion("/pitch-control/events/e1")
    update.persist()

    assertNull(prefs.getString("e1", null))
    assertEquals(setOf("e2"), prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet()))
    assertEquals(emptySet<String>(), prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()))
  }

  @Test
  fun `optimistic goal payloads survive deletion while their tracking ids clear`() {
    prefs.edit()
      .putString("goal-1", "{\"id\":\"goal-1\"}")
      .putStringSet(WatchEventQueue.optimisticGoalIdsPreferenceKey, setOf("goal-1"))
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("goal-1"))
      .putStringSet(WatchEventQueue.publishedIdsPreferenceKey, setOf("goal-1"))
      .apply()

    val update = WatchDataLayerUpdate(prefs)
    update.applyEventDeletion("/pitch-control/events/goal-1")
    update.persist()

    assertEquals("{\"id\":\"goal-1\"}", prefs.getString("goal-1", null))
    assertEquals(emptySet<String>(), prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet()))
    assertEquals(emptySet<String>(), prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()))
  }

  @Test
  fun `invalid and unrelated deleted paths keep the event and tracking ids`() {
    prefs.edit()
      .putString("e1", "{\"id\":\"e1\"}")
      .putStringSet(WatchEventQueue.pendingIdsPreferenceKey, setOf("e1"))
      .putStringSet(WatchEventQueue.publishedIdsPreferenceKey, setOf("e1"))
      .apply()

    val update = WatchDataLayerUpdate(prefs)
    update.applyEventDeletion("/pitch-control/events/")
    update.applyEventDeletion("/pitch-control/events/../outside")
    update.applyEventDeletion("/pitch-control/events/${"a".repeat(101)}")
    update.applyEventDeletion("/pitch-control/context")
    update.persist()

    assertEquals("{\"id\":\"e1\"}", prefs.getString("e1", null))
    assertEquals(setOf("e1"), prefs.getStringSet(WatchEventQueue.pendingIdsPreferenceKey, emptySet()))
    assertEquals(setOf("e1"), prefs.getStringSet(WatchEventQueue.publishedIdsPreferenceKey, emptySet()))
  }
}
