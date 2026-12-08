<script lang="ts">
	import { untrack } from 'svelte';
	import { useNodeConnections, useNodesData, useSvelteFlow } from '@xyflow/svelte';

	const { updateNode, updateNodeData } = useSvelteFlow();

	const node = useNodesData(() => ({ nodeIds: 'a' }));
	const nodes = useNodesData(() => ({ nodeIds: ['a', 'b'] }));
	// node `a` has no incoming connection, so there is no source id to look up
	const connections = useNodeConnections(() => ({ id: 'a', handleType: 'target' }));
	const sourceNode = useNodesData(() => ({ nodeIds: connections.current[0]?.source }));

	// only used by the e2e test to check that position and selection changes don't trigger the hooks
	let renders = $state(0);
	$effect(() => {
		// eslint-disable-next-line @typescript-eslint/no-unused-expressions
		(node.current, nodes.current, sourceNode.current);
		untrack(() => renders++);
	});

	function move() {
		updateNode('a', (node) => ({ position: { x: node.position.x + 10, y: node.position.y } }));
	}

	function toggleSelection() {
		updateNode('a', (node) => ({ selected: !node.selected }));
	}

	function update() {
		updateNodeData('a', { value: 'updated' });
	}
</script>

<div class="nodes-data-panel">
	<output data-testid="data-renders" hidden>{renders}</output>
	<div>
		useNodesData('a'): <output data-testid="node-data"
			>{String(node.current?.data.value ?? 'missing')}</output
		>
	</div>
	<div>
		useNodesData(['a', 'b']):
		<output data-testid="nodes-data"
			>{nodes.current.map(({ id, data }) => `${id}:${String(data.value ?? '')}`).join(',')}</output
		>
	</div>
	<div>
		useNodesData(undefined): <output data-testid="source-node-data"
			>{JSON.stringify(sourceNode.current)}</output
		>
	</div>
	<div class="buttons">
		<button onclick={move}>Move observed node</button>
		<button onclick={toggleSelection}>Select observed node</button>
		<button onclick={update}>Update observed data</button>
	</div>
</div>

<style>
	.nodes-data-panel {
		display: grid;
		gap: 4px;
		padding: 8px;
		background: white;
		border: 1px solid #ddd;
	}

	.buttons {
		display: flex;
		gap: 4px;
	}
</style>
