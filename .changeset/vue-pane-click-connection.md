---
'@xyflow/vue': patch
---

Cancel pending click connections when clicking the pane and emit `clickConnectEnd`. Dropping a dragged connection on the pane no longer emits `paneClick`.
