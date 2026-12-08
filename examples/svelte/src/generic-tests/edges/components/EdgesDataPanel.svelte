<script lang="ts">
	import { untrack } from 'svelte';
	import { useEdgesData, useSvelteFlow } from '@xyflow/svelte';

	const { updateEdge, updateEdgeData } = useSvelteFlow();

	const edge = useEdgesData(() => ({ edgeIds: 'a-b' }));
	const edges = useEdgesData(() => ({ edgeIds: ['a-b', 'b-c', 'missing'] }));
	const missingEdge = useEdgesData(() => ({ edgeIds: 'missing' }));

	// only used by the e2e test to check that selection changes don't trigger the hooks
	let renders = $state(0);
	$effect(() => {
		// eslint-disable-next-line @typescript-eslint/no-unused-expressions
		(edge.current, edges.current, missingEdge.current);
		untrack(() => renders++);
	});

	function toggleSelection() {
		updateEdge('a-b', (edge) => ({ selected: !edge.selected }));
	}

	function increment() {
		updateEdgeData('a-b', (edge) => ({ value: Number(edge.data?.value ?? 0) + 1 }));
	}
</script>

<div class="edges-data-panel">
	<output data-testid="data-renders" hidden>{renders}</output>
	<div>
		useEdgesData('a-b'): <output data-testid="edge-data"
			>{String(edge.current?.data?.value ?? 'missing')}</output
		>
	</div>
	<div>
		useEdgesData(['a-b', 'b-c', 'missing']):
		<output data-testid="edges-data"
			>{edges.current.map(({ id, data }) => `${id}:${String(data?.value ?? '')}`).join(',')}</output
		>
	</div>
	<div>
		useEdgesData('missing'): <output data-testid="missing-edge-data"
			>{JSON.stringify(missingEdge.current)}</output
		>
	</div>
	<div class="buttons">
		<button onclick={toggleSelection}>Select observed edge</button>
		<button onclick={increment}>Increment observed data</button>
	</div>
</div>

<style>
	.edges-data-panel {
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
