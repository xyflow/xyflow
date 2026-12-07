export default {
  flowProps: {
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 'a', data: { label: 'a' }, position: { x: 300, y: 100 } },
      { id: 'b', data: { label: 'b' }, position: { x: 1500, y: 900 } },
    ],
    edges: [{ id: 'ab', source: 'a', target: 'b' }],
  },
  controlsProps: {},
} satisfies FlowConfig;
