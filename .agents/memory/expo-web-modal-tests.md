---
name: Expo web modal tests
description: Avoid false positives when browser tests locate controls inside React Native Web modals.
---

React Native Web may keep modal descendants and inactive route controls in the document while hidden. Repeated test IDs can therefore match a control from another screen.

**Why:** Browser testing showed that selectors could match modal fields or navigation controls from inactive screens, causing tests to interact with the wrong state.

**How to apply:** For Expo web tests, check visibility through the element's ancestors and confirm the active screen state before interacting. Seed a scheduled match directly when match-creation setup is outside the browser flow being tested.
