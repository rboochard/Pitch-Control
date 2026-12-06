# Keep Wear OS entry points and the event queue referenced by the data-layer service.
-keep class com.pitchcontrol.app.WatchActivity { *; }
-keep class com.pitchcontrol.app.WatchDataLayerService { *; }
-keep class com.pitchcontrol.app.WatchEventQueue { *; }
