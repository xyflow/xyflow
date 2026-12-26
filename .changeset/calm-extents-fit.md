---
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
'@xyflow/system': patch
---

Keep the viewport inside of the `translateExtent` when calling `fitView`. Svelte Flow also applies a `translateExtent` that changes after the first render
