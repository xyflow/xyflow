<script lang="ts">
	import { NodeResizer, type NodeProps } from '@xyflow/svelte';

	let { width = 0 }: NodeProps = $props();
	let finishedWidth = $state<number>();
</script>

<!-- `maxHeight` changes with every resize step -->
<NodeResizer maxHeight={width * 2} onResizeEnd={() => (finishedWidth = width)} />
<output data-testid="finished-width">{finishedWidth}</output>
