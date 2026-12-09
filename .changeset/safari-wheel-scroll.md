---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Only bind the non-passive wheel listener when a wheel gesture is enabled, so a mouse wheel scrolls the page in Safari when `zoomOnScroll`, `panOnScroll` and `zoomOnPinch` are disabled and `preventScrolling` is `false`.
