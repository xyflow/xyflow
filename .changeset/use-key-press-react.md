---
'@xyflow/react': patch
---

Fix key combinations in `useKeyPress`:

- Trigger a combination again when its key is pressed again, e.g. `z` while holding `Control` or `Meta`.
- Don't miss key presses when the key codes are passed as an inline array, e.g. `useKeyPress(['Shift+Z', 'Control+z'])`.
- Don't get stuck when the value of a held key changes, e.g. a held `z` that repeats as `Z` after pressing `Shift`.
- Only release the keys and combinations that contain the released key, e.g. releasing `Meta` keeps `useKeyPress('Shift')` pressed and releasing `Space` keeps `useKeyPress(['Shift', 'Space'])` pressed while `Shift` is held.
