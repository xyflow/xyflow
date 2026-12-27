export default {
  flowProps: {
    snapToGrid: true,
    snapGrid: [12.5, 12.5],
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: '1', data: { label: '1' }, position: { x: 100, y: 100 }, selected: true },
      { id: '2', data: { label: '2' }, position: { x: 300.25, y: 212.5 }, selected: true },
    ],
    edges: [],
  },
} satisfies FlowConfig;
