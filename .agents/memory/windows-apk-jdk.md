---
name: Windows APK JDK selection
description: JDK versions that work reliably with this Expo app's Android Prefab and CMake tasks.
---

For Windows APK builds of this project, use JDK 21 (preferred) or JDK 17 for Gradle. JDK 25 can cause Android Gradle Prefab configuration to fail in native CMake tasks for React Native modules with `WARNING: A restricted method in java.lang.System has been called`.

**Why:** The Prefab task treats this JDK 25 native-access warning as a fatal configuration error rather than a harmless Gradle warning.

**How to apply:** Keep `JAVA_HOME` and Android Studio's Gradle JDK aligned. Prefer an installed/cached JDK 21 or 17 over the bundled Android Studio runtime, which may be newer. Check the Java version before running native CMake builds.
