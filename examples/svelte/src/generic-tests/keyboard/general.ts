export default {
	flowProps: {
		fitView: true,
		selectionKey: 'Shift',
		multiSelectionKey: 'Alt',
		zoomOnScroll: false,
		zoomActivationKey: 'Meta',
		nodes: [
			{ id: 'a', data: { label: 'a' }, position: { x: 0, y: 0 } },
			{ id: 'b', data: { label: 'b' }, position: { x: 200, y: 0 } }
		],
		edges: [{ id: 'ab', source: 'a', target: 'b' }]
	}
} satisfies FlowConfig;
