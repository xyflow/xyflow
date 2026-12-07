<script lang="ts">
	import { untrack } from 'svelte';
	import {
		useEdges,
		useNodes,
		useNodesInitialized,
		useSvelteFlow,
		useViewport,
		type NodeProps
	} from '@xyflow/svelte';

	import { formatViewport, viewportEvents } from './viewport-events.svelte';

	let {}: NodeProps = $props();

	const round = (value: number) => Math.round(value * 100) / 100;

	// Renders the results of the hooks, so that the Playwright tests can read them
	const nodes = useNodes();
	const edges = useEdges();
	const nodesInitialized = useNodesInitialized();
	const viewport = useViewport();
	const { addNodes, deleteElements } = useSvelteFlow();

	let initializedHistory = $state<boolean[]>([]);

	$effect(() => {
		const initialized = nodesInitialized.current;
		untrack(() => {
			if (initializedHistory.at(-1) !== initialized) {
				initializedHistory = [...initializedHistory, initialized];
			}
		});
	});

	const userNodes = $derived(
		nodes.current
			.filter((node) => node.id !== 'probe')
			.map(
				(node) =>
					`${node.id}@${round(node.position.x)},${round(node.position.y)}:${node.measured?.width ? 'measured' : 'unmeasured'}`
			)
	);
</script>

<div class="nodrag nopan">
	<output data-testid="hook-nodes">{userNodes.join(';')}</output>
	<output data-testid="hook-edges">{edges.current.map((edge) => edge.id).join(',')}</output>
	<output data-testid="hook-nodes-initialized">{initializedHistory.join(',')}</output>
	<output data-testid="hook-viewport">{formatViewport(viewport.current)}</output>
	<output data-testid="hook-viewport-events">{viewportEvents.events.join(';')}</output>
	<output data-testid="hook-viewport-changes">{viewportEvents.changes}</output>
	<button onclick={() => addNodes({ id: 'c', data: { label: 'c' }, position: { x: 500, y: 200 } })}>
		Add node
	</button>
	<button onclick={() => deleteElements({ edges: [{ id: 'ab' }] })}>Delete edge</button>
</div>
