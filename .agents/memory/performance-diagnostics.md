---
name: Diagnostics privacy
description: Privacy constraints for measuring Pitch Control performance.
---

Keep performance diagnostics on-device, session-only, and aggregate. Do not collect player names, stable player IDs, contact details, match notes, event contents, or location. Do not send diagnostics automatically to a server.

**Why:** The app is offline-first and contains youth-player data; the user agreed to local-only performance measurements.

**How to apply:** Instrument timings, byte counts, record counts, screen commits, and queue sizes only. If diagnostics are ever shared, make it an explicit user action and review the export for personal data first.
