<script lang="ts">
	import {
		Background,
		Controls,
		MiniMap,
		Panel,
		SvelteFlow,
		type SvelteFlowProps
	} from '@xyflow/svelte';

	import '@xyflow/svelte/style.css';

	let { flowConfig }: { flowConfig: FlowConfig } = $props();

	// Create writables here so it is easier to create test cases
	let nodes = $state.raw(flowConfig.flowProps?.nodes ?? []);
	let edges = $state.raw(flowConfig.flowProps?.edges ?? []);

	const flowProps: SvelteFlowProps = $derived({ ...flowConfig.flowProps });
</script>

<svelte:head>
	{#if flowConfig.css}
		{@html `<style>${flowConfig.css}</style>`}
	{/if}
</svelte:head>

<SvelteFlow {...flowProps} bind:nodes bind:edges>
	{#if flowConfig.panelProps}
		<Panel {...flowConfig.panelProps}>
			{#if flowConfig.panelComponent}
				<flowConfig.panelComponent />
			{/if}
		</Panel>
	{/if}
	{#if flowConfig.minimapProps}
		<MiniMap {...flowConfig.minimapProps} />
	{/if}
	{#if flowConfig.controlsProps}
		<Controls {...flowConfig.controlsProps} />
	{/if}
	{#if flowConfig.backgroundProps}
		<Background {...flowConfig.backgroundProps} />
	{/if}
</SvelteFlow>
