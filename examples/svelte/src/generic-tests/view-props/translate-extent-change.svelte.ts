import type { CoordinateExtent } from '@xyflow/svelte';

let translateExtent = $state.raw<CoordinateExtent>([
	[0, 0],
	[3000, 3000]
]);

export default {
	flowProps: {
		get translateExtent() {
			return translateExtent;
		},
		onnodeclick: () => {
			translateExtent = [
				[0, 0],
				[1300, 740]
			];
		},
		nodes: [{ id: '1', data: { label: '1' }, position: { x: 100, y: 100 } }],
		edges: []
	}
} satisfies FlowConfig;
