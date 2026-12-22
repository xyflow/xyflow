---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Ignore `changeParent` calls that make a node a child of one of its descendants, which created a parent cycle.
