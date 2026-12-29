---
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Fix edge labels not being announced in Firefox by adding `role="presentation"` to edge wrapper `<svg>` elements, and hide decorative `<Background />` and marker `<svg>` elements from screen readers with `aria-hidden="true"`.
