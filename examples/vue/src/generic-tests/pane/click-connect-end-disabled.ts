import SourceOnlyNode from './components/SourceOnlyNode.vue';

export default {
  flowProps: {
    fitView: true,
    nodeTypes: { sourceOnly: SourceOnlyNode },
    nodes: [
      { id: '1', type: 'sourceOnly', position: { x: 0, y: 0 }, data: {} },
      { id: '2', position: { x: 0, y: 150 }, data: { label: 'Target' } },
    ],
    edges: [],
    // passed to <VueFlow> via v-bind, so these are registered as event listeners
    onPaneClick: () => console.log('pane-click'),
    onClickConnectStart: () => console.log('click-connect-start'),
    onClickConnectEnd: ({ connectionState }) => console.log('click-connect-end', JSON.stringify(connectionState)),
  },
} satisfies FlowConfig;
