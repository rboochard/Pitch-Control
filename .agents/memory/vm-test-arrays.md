---
name: VM-loaded test values
description: Cross-realm values returned by the lineup test loader can fail strict equality checks unexpectedly.
---

Values returned by TypeScript modules loaded through `vm.runInNewContext` may have different JavaScript realm prototypes than values constructed by the test script. `assert.deepEqual` can fail for arrays that contain the same values.

**Why:** The local test harness transpiles and evaluates helper modules in a VM context, so realm identity affects strict structural comparisons.

**How to apply:** When testing arrays or objects returned by `loadTypeScript`, compare a primitive representation or normalize the value into the test script's realm before deep comparison.
