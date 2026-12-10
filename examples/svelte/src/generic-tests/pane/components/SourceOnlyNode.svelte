<script lang="ts">
	import { Handle, Position, type NodeProps } from '@xyflow/svelte';

	let {}: NodeProps = $props();
</script>

<!-- a source handle that can start connections but never be a connection's end -->
<div class="source-only">
	Source only
	<Handle type="source" position={Position.Bottom} isConnectableEnd={false} />
</div>

<style>
	.source-only {
		padding: 10px;
		border: 1px solid #1a192b;
		background: white;
	}
</style>
