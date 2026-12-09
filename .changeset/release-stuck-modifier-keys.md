---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Release modifier keys like `Shift` or `Meta` that got stuck because the browser never sent their `keyup` event, e.g. after using the macOS screenshot shortcuts in Chrome. The flow no longer stays in selection, multi-selection, pan or zoom activation mode until the key is pressed again.
