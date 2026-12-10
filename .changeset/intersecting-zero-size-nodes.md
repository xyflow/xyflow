---
"@xyflow/react": patch
"@xyflow/svelte": patch
"@xyflow/vue": patch
"@xyflow/system": patch
---

Do not report nodes without a size (e.g. hidden or not yet measured nodes) as intersecting in `getIntersectingNodes` and `isNodeIntersecting`.
