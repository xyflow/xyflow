---
'@xyflow/vue': patch
---

Release key combinations passed as an array to `useKeyPress`, e.g. `['Shift+Z', 'Control+z']` no longer stays pressed after releasing `Control+z`

Releasing another key no longer releases a pressed combination, e.g. `Shift+Z` stays pressed when `x` is pressed and released in between

Releasing a key keeps the other keys of the list pressed, e.g. `useKeyPress(['Shift', 'Space'])` stays pressed when `Space` is released while holding `Shift`

Release keys whose keyup got lost while `Meta` was pressed on macOS, so e.g. `useKeyPress('Space')` doesn't stay pressed after `Space` and `Meta` are released

Trigger a combination again when the key gets pressed again after its keyup got lost, e.g. pressing `z` twice while holding `Meta` on macOS
