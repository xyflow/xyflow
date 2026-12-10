<script lang="ts">
	import { useSvelteFlow } from '@xyflow/svelte';

	const { getIntersectingNodes, isNodeIntersecting, getInternalNode } = useSvelteFlow();
	let intersecting = $state('');
	let hiddenIntersects = $state('');

	function check() {
		intersecting = getIntersectingNodes({ id: 'target' })
			.map((node) => node.id)
			.join(',');

		const target = getInternalNode('target')!;
		const targetRect = {
			...target.internals.positionAbsolute,
			width: target.measured.width ?? 0,
			height: target.measured.height ?? 0
		};
		hiddenIntersects = String(isNodeIntersecting({ id: 'hidden' }, targetRect));
	}
</script>

<div class="nodrag nopan" style="padding: 8px; background: white;">
	<button onclick={check}>Check intersections</button>
	<output data-testid="intersecting-nodes">{intersecting}</output>
	<output data-testid="hidden-intersects">{hiddenIntersects}</output>
</div>
