---
'@xyflow/react': patch
---

Detect repeated key combinations in `useKeyPress` while the modifier stays pressed, e.g. pressing `z` again while holding `Control` triggers `Control+z` again

A held key no longer gets stuck when its key value changes, e.g. a held `z` that repeats as `Z` after pressing `Shift` again

Releasing another key no longer releases a pressed key or combination, e.g. releasing `Meta` while holding `Shift` keeps `useKeyPress('Shift')` pressed

Releasing a key keeps the other keys of the list pressed, e.g. `useKeyPress(['Shift', 'Space'])` stays pressed when `Space` is released while holding `Shift`

Trigger a combination again when the key gets pressed again after its keyup got lost, e.g. pressing `z` twice while holding `Meta` on macOS
