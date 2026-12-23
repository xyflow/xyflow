---
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Fix `base.css` applying the system color mode. The flow now follows the `color-scheme` of the page unless `style.css` or `xy-theme.css` is used.
