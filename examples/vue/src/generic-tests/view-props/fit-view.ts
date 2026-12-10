export default {
  flowProps: {
    fitView: true,
    minZoom: 0.2,
    nodes: [
      { id: '1', data: { label: '1' }, position: { x: -500, y: 0 } },
      { id: '2', data: { label: '2' }, position: { x: 500, y: 0 } },
    ],
    edges: [],
  },
} satisfies FlowConfig;
