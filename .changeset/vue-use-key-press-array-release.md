---
'@xyflow/vue': patch
---

Release key combinations passed as an array to `useKeyPress`, e.g. `['Shift+Z', 'Control+z']` no longer stays pressed after releasing `Control+z`

Releasing another key no longer releases a pressed combination, e.g. `Shift+Z` stays pressed when `x` is pressed and released in between
