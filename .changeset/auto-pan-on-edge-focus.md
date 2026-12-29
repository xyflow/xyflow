---
'@xyflow/system': minor
'@xyflow/react': minor
'@xyflow/svelte': minor
'@xyflow/vue': minor
---

Add `autoPanOnEdgeFocus` option across React Flow, Svelte Flow, and Vue Flow to automatically pan the viewport when an edge receives keyboard focus. Accepts a boolean (default `true`) or a callback `(edge) => XYPosition | null | undefined` to specify a custom center point.
