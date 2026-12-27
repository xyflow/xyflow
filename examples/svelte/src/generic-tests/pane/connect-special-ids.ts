export default {
	flowProps: {
		fitView: false,
		nodes: [
			{
				id: 'C:\\flows\\"a"',
				data: { label: 'source' },
				position: { x: 100, y: 50 },
				type: 'input'
			},
			{
				id: 'C:\\flows\\"b"',
				data: { label: 'target' },
				position: { x: 100, y: 250 },
				type: 'output'
			}
		],
		edges: []
	}
} satisfies FlowConfig;
