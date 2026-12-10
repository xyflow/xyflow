---
"@xyflow/vue": patch
---

Only update `useEdgesData` when the `id`, `type` or `data` of an observed edge changes, and return an edge's `data` as is instead of turning a missing `data` into `null`.
