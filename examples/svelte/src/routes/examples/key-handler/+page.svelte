<script lang="ts">
	import { SvelteFlow, Background, Panel, type Node, type Edge } from '@xyflow/svelte';

	import '@xyflow/svelte/style.css';

	let nodes = $state.raw<Node[]>([
		{ id: '1', type: 'input', data: { label: 'Node 1' }, position: { x: 250, y: 5 } },
		{ id: '2', data: { label: 'Node 2' }, position: { x: 100, y: 100 } },
		{ id: '3', data: { label: 'Node 3' }, position: { x: 400, y: 100 } }
	]);

	let edges = $state.raw<Edge[]>([
		{ id: 'e1-2', source: '1', target: '2' },
		{ id: 'e1-3', source: '1', target: '3' }
	]);

	let container: HTMLDivElement;
	let selectionMode = $state(false);

	// the store isn't public, so we read the selection key state from the pane's `selection` class
	$effect(() => {
		const pane = container.querySelector('.svelte-flow__pane');

		if (!pane) {
			return;
		}

		const update = () => (selectionMode = pane.classList.contains('selection'));
		const observer = new MutationObserver(update);

		update();
		observer.observe(pane, { attributes: true, attributeFilter: ['class'] });

		return () => observer.disconnect();
	});
</script>

<div bind:this={container} style="height: 100%">
	<SvelteFlow bind:nodes bind:edges fitView>
		<Background />
		<Panel position="top-left">
			<div>Selection mode (Shift): {selectionMode}</div>
			<div style="margin-top: 8px; font-size: 12px; max-width: 320px">
				Hold Shift and press Cmd+4 (macOS screenshot), then cancel with Esc and release all keys.
				Selection mode should turn off with the next click, scroll or key press.
			</div>
		</Panel>
	</SvelteFlow>
</div>
