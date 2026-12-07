export default {
  flowProps: {
    snapToGrid: true,
    snapGrid: [100, 100],
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [{ id: '1', data: { label: '1' }, position: { x: 200, y: 200 } }],
    edges: [],
  },
} satisfies FlowConfig;
