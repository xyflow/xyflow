---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Use `node.a11yDescription.default` when keyboard support is on and `node.a11yDescription.keyboardDisabled` only when `disableKeyboardA11y` is set.
If you set your node description on `node.a11yDescription.keyboardDisabled` to work around this, move it to `node.a11yDescription.default`.
