import SourceOnlyNode from './components/SourceOnlyNode.svelte';

export default {
	flowProps: {
		fitView: true,
		nodeTypes: { sourceOnly: SourceOnlyNode },
		nodes: [
			{ id: '1', type: 'sourceOnly', position: { x: 0, y: 0 }, data: {} },
			{ id: '2', position: { x: 0, y: 150 }, data: { label: 'Target' } }
		],
		edges: [],
		onpaneclick: () => console.log('pane-click'),
		onclickconnectstart: () => console.log('click-connect-start'),
		onclickconnectend: (_event, connection) =>
			console.log('click-connect-end', JSON.stringify(connection))
	}
} satisfies FlowConfig;
