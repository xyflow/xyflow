export default {
	flowProps: {
		fitView: true,
		// a key definition with a modifier, it should get released when Meta is not pressed anymore
		selectionKey: { key: 's', modifier: 'meta' },
		deleteKey: ['Delete', { key: 'd', modifier: 'ctrl' }],
		nodes: [
			{ id: 'a', data: { label: 'a' }, position: { x: 0, y: 0 } },
			{ id: 'b', data: { label: 'b' }, position: { x: 200, y: 0 } }
		],
		edges: [{ id: 'ab', source: 'a', target: 'b' }]
	}
} satisfies FlowConfig;
