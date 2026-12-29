---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
---

Fix missing edges when `addEdge` creates the same id for two different connections, for example from node `1` with handle `0` and from node `10`.
