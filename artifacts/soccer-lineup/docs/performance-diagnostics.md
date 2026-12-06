# Performance diagnostics

Open **Settings → Data → Performance diagnostics** to see measurements for the current app session.

The diagnostics stay in memory on the device and reset when the app closes. They record durations, byte counts, record counts, screen commit counts, and wearable queue counts only. They do not retain names, IDs, notes, contacts, event details, or location, and they do not send analytics online.

The screen reports:

- Local data read time and time until the app is ready
- Approximate stored bytes read and active-team record counts
- Save duration, serialization/encryption/storage time, bytes written, changed or skipped slices, failures, and coalesced updates
- Lineup, Roster, and Game Day screen commits
- Wearable inbox checks, queue sizes, oldest event age, and read failures

Use **Reset counters** to clear session activity while keeping the launch baseline.

## Synthetic persistence benchmark

Run from the workspace root:

```sh
pnpm --dir artifacts/soccer-lineup run benchmark:local-data
```

The benchmark uses the production slice and manifest logic with synthetic team and match data. It reports small, medium, and large fixtures and checks that an unchanged snapshot writes no slices, a settings change writes one slice, and one saved-team history change writes one slice.

Benchmark timings use in-memory storage and identity encryption. They measure JavaScript serialization, parsing, and data-shape work, not real device encryption or AsyncStorage I/O. Compare runs on the same machine; use the on-device diagnostics for actual Android timing.
