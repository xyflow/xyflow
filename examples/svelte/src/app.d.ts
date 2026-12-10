// See https://kit.svelte.dev/docs/types#app

import type {
	BackgroundProps,
	Edge,
	MiniMap,
	MiniMapProps,
	Node,
	PanelProps,
	SvelteFlowProps
} from '@xyflow/svelte';

import type { Component } from 'svelte';

// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface Platform {}
	}

	interface FlowConfig {
		flowProps?: Omit<SvelteFlowProps, 'nodes' | 'edges'> & { nodes: Node[]; edges: Edge[] };
		panelProps?: PanelProps;
		/** rendered inside the `<Panel>` (panels take their content as a snippet, not a prop) */
		panelComponent?: Component;
		backgroundProps?: BackgroundProps;
		controlsProps?: ControlsProps;
		minimapProps?: MiniMapProps;
		/** global CSS that is added to the page, e.g. to make the page itself scrollable */
		css?: string;
	}
}

export {};
