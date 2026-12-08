---
'@xyflow/system': patch
'@xyflow/react': patch
'@xyflow/svelte': patch
'@xyflow/vue': patch
---

Use `ariaLabelConfig['node.a11yDescription.default']` for node descriptions when keyboard support is on and `node.a11yDescription.keyboardDisabled` only when `disableKeyboardA11y` is set. The default texts are swapped accordingly, so the default announcement doesn't change.

If you set your node description on `node.a11yDescription.keyboardDisabled` to work around this, move it to `node.a11yDescription.default`.
