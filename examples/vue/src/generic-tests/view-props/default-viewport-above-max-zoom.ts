export default {
  flowProps: {
    maxZoom: 1.5,
    defaultViewport: { x: 0, y: 0, zoom: 2 },
    nodes: [{ id: '1', data: { label: '1' }, position: { x: 100, y: 100 } }],
    edges: [],
  },
} satisfies FlowConfig;
