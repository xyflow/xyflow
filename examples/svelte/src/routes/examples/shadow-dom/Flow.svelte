<script lang="ts">
	import { SvelteFlow, type Node } from '@xyflow/svelte';

	let { onclick }: { onclick: (label: string) => void } = $props();

	let nodes = $state.raw<Node[]>([
		{ id: 'a', position: { x: 40, y: 40 }, data: { label: 'Node A' } }
	]);
	let edges = $state.raw([]);
</script>

<!-- a high drag threshold lets the e2e test release the mouse outside the node without dragging it -->
<SvelteFlow
	bind:nodes
	bind:edges
	nodeDragThreshold={20}
	onnodeclick={({ node }) => onclick(`Node ${node.id}`)}
	onpaneclick={() => onclick('Pane')}
/>
