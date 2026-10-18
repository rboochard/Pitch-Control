---
name: Expo web modal tests
description: Avoid false positives when browser tests locate controls inside React Native Web modals.
---

React Native Web may keep modal descendants in the document while a modal is hidden. Finding a test ID in the DOM does not prove the control is visible or interactive.

**Why:** Browser testing showed that a selector could match a modal field even though its form was not open, causing the test to proceed with the wrong screen state.

**How to apply:** For Expo web tests, check element visibility and the relevant screen state before interacting. Seed a scheduled match directly when match-creation setup is outside the browser flow being tested.
