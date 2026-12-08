export default {
  flowProps: {
    minZoom: 1,
    defaultViewport: { x: 0, y: 0, zoom: 0.2 },
    nodes: [{ id: '1', data: { label: '1' }, position: { x: 100, y: 100 } }],
    edges: [],
  },
} satisfies FlowConfig;
