import EdgesDataPanel from './components/EdgesDataPanel.vue';

export default {
  flowProps: {
    nodes: [
      { id: 'a', data: { label: 'a' }, position: { x: 0, y: 150 } },
      { id: 'b', data: { label: 'b' }, position: { x: 200, y: 250 } },
      { id: 'c', data: { label: 'c' }, position: { x: 400, y: 350 } },
    ],
    edges: [
      { id: 'a-b', source: 'a', target: 'b', data: { value: 0 } },
      { id: 'b-c', source: 'b', target: 'c' },
    ],
  },
  panelProps: {
    position: 'top-left',
  },
  panelComponent: EdgesDataPanel,
} satisfies FlowConfig;
