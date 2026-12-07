import HooksNode from './components/HooksNode.svelte';
import { onmovestart, onmove, onmoveend } from './components/viewport-events.svelte';

export default {
	flowProps: {
		nodeTypes: { hooks: HooksNode },
		initialViewport: { x: 0, y: 0, zoom: 1 },
		// start dragging immediately, so a dragged node moves by exactly the pointer movement
		nodeDragThreshold: 0,
		onmovestart,
		onmove,
		onmoveend,
		nodes: [
			{
				id: 'probe',
				type: 'hooks',
				data: {},
				position: { x: 0, y: 0 },
				selectable: false,
				draggable: false,
				style: 'pointer-events: all'
			},
			{ id: 'a', data: { label: 'a' }, position: { x: 100, y: 300 } },
			{ id: 'b', data: { label: 'b' }, position: { x: 300, y: 300 } }
		],
		edges: [{ id: 'ab', source: 'a', target: 'b' }]
	}
} satisfies FlowConfig;
