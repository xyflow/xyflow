export default {
  flowProps: {
    translateExtent: [
      [0, 0],
      [400, 300],
    ],
    fitView: true,
    nodes: [
      { id: '1', data: { label: '1' }, position: { x: 0, y: 0 } },
      { id: '2', data: { label: '2' }, position: { x: 200, y: 100 } },
    ],
    edges: [],
  },
} satisfies FlowConfig;
