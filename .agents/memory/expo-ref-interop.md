---
name: Expo ref interoperability
description: React type-copy mismatches when forwarding refs to Expo dependencies.
---

Prefer structurally compatible callback adapters when forwarding refs across Expo dependency boundaries, rather than casting between named React Ref unions.

**Why:** The keyboard-controller dependency resolves a different React type copy. Its callback-cleanup return type can make two identically printed Ref types incompatible. ForwardedRef also declares a void callback return even when runtime ref callbacks can provide cleanup.

**How to apply:** Forward the common scroll-view interface through a callback with an explicit compatible return. Treat a forwarded callback's runtime return as unknown before checking for a cleanup function, and preserve cleanup when present. Do not change SDK dependencies merely to work around this type boundary.
