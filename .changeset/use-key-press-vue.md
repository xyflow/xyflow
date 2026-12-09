---
'@xyflow/vue': patch
---

Fix key combinations in `useKeyPress`:

- Support combinations with more than two keys, e.g. `Control+Shift+z`, and the space bar as `' '`.
- Release combinations passed as an array, e.g. `['Shift+Z', 'Control+z']` after releasing `Control+z`.
- Trigger a combination again when its key is pressed again while holding `Meta` on macOS.
- Release keys whose `keyup` got lost while `Meta` was held on macOS.
- Only release the keys and combinations that contain the released key, e.g. `Shift+Z` stays pressed when `x` is pressed and released in between and `useKeyPress(['Shift', 'Space'])` stays pressed when `Space` is released while holding `Shift`.
