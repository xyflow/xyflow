---
'@xyflow/react': patch
---

Don't miss key presses in `useKeyPress` when the key codes are passed as an inline array, e.g. `useKeyPress(['Shift+Z', 'Control+z'])` next to another `useKeyPress` that updates on the same key
