export default {
  flowProps: {
    fitView: true,
    nodes: [
      { id: '1', type: 'input', position: { x: 0, y: 0 }, data: { label: 'Source' } },
      { id: '2', position: { x: 0, y: 150 }, data: { label: 'Target' } },
    ],
    edges: [],
    // passed to <VueFlow> via v-bind, so these are registered as event listeners
    onPaneClick: () => console.log('pane-click'),
    onClickConnectStart: () => console.log('click-connect-start'),
    onClickConnectEnd: ({ connectionState }) => console.log('click-connect-end', JSON.stringify(connectionState)),
  },
} satisfies FlowConfig;
