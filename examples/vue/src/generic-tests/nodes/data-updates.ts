import NodesDataPanel from './components/NodesDataPanel.vue';

export default {
  flowProps: {
    nodes: [
      { id: 'a', data: { value: 'initial' }, position: { x: 0, y: 150 } },
      { id: 'b', data: {}, position: { x: 200, y: 150 } },
    ],
    edges: [],
  },
  panelProps: {
    position: 'top-left',
  },
  panelComponent: NodesDataPanel,
} satisfies FlowConfig;
