export default {
  flowProps: {
    nodeExtent: [
      [0, 0],
      [300, 300],
    ],
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [{ id: '1', data: { label: '1' }, position: { x: 500, y: 500 } }],
    edges: [],
  },
} satisfies FlowConfig;
