<script lang="ts">
	import { mount, unmount } from 'svelte';
	import flowStyles from '@xyflow/svelte/style.css?inline';

	import Flow from './Flow.svelte';

	let host: HTMLDivElement;
	let lastClick = $state('No clicks');

	$effect(() => {
		const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });

		const style = document.createElement('style');
		style.textContent = flowStyles;
		const container = document.createElement('div');
		container.style.height = '100%';
		root.replaceChildren(style, container);

		const flow = mount(Flow, {
			target: container,
			props: { onclick: (label: string) => (lastClick = label) }
		});

		return () => {
			unmount(flow);
			root.replaceChildren();
		};
	});
</script>

<output data-testid="last-click">{lastClick}</output>
<div bind:this={host} style="height: 400px"></div>
