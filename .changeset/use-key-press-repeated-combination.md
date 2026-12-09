---
'@xyflow/react': patch
---

Detect repeated key combinations in `useKeyPress` while the modifier stays pressed, e.g. pressing `z` again while holding `Control` triggers `Control+z` again

A held key no longer gets stuck when its key value changes, e.g. a held `z` that repeats as `Z` after pressing `Shift` again
