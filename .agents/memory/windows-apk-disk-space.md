---
name: Windows APK disk space
description: Disk-space failure mode and preflight guidance for building both Android APKs on Windows.
---

Keep at least 20 GB free on the drive containing the project before a first or clean build of both APKs. React Native native-code compilation creates large temporary CMake/Ninja outputs; low space can surface as Clang's `IO failure on output stream: No space left on device`.

**Why:** A Windows release build exhausted disk space while compiling Reanimated for x86_64, making the native compiler look like it had crashed even though the underlying issue was storage.

**How to apply:** Check free space before building, free space or remove obsolete generated build outputs if needed, then rerun the same APK builder. Preserve source files and the app signing keystore.
