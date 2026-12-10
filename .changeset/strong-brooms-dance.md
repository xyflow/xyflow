---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Keep a handle with `isConnectableEnd` set to `false` clickable while it's the start of a click connection, prevent a connection drag ending on the same handle from starting a click connection, and align `isConnectableStart` and `isConnectableEnd` behavior across libraries.
