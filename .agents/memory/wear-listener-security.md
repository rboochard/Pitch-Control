---
name: Wearable listener security
description: Security and manifest guidance for Wear OS Data Layer listeners.
---

Use `WearableListenerService` with the current Data Layer event action and path filters. Do not add a guessed `android:permission` string to protect the service; Google Play services handles its own binding checks. The legacy `com.google.android.gms.wearable.BIND_LISTENER` action is deprecated.

**Why:** A listener permission string that looks plausible but is not the supported binding mechanism can block the service from receiving events without improving security.

**How to apply:** Before changing phone/watch listener manifests, verify the current official Wear OS Data Layer guidance and keep payload validation, path scoping, and bounded queues in the app.
