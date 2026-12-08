export default {
  flowProps: {
    translateExtent: [
      [0, 0],
      [3000, 3000],
    ],
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [{ id: '1', data: { label: '1' }, position: { x: 100, y: 100 } }],
    edges: [],
  },
} satisfies FlowConfig;
