---
'@xyflow/react': patch
'@xyflow/system': patch
'@xyflow/vue': patch
---

Fix nested `expandParent` dragging so opted-in ancestors grow to enclose their children. Keep opposite edges stable during fractional drags and avoid redundant position changes. Preserve sibling positions, nonzero node origins, and the dragged node's position when releasing or reversing a drag.
