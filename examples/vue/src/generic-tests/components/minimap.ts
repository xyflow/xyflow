export default {
  flowProps: {
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    // start dragging immediately, so a dragged node moves by exactly the pointer movement
    nodeDragThreshold: 0,
    nodes: [
      { id: 'a', data: { label: 'a' }, position: { x: 100, y: 100 } },
      { id: 'b', data: { label: 'b' }, position: { x: 400, y: 300 } },
      { id: 'hidden', data: { label: 'hidden' }, position: { x: 700, y: 100 }, hidden: true },
    ],
    edges: [{ id: 'ab', source: 'a', target: 'b' }],
  },
  minimapProps: {},
} satisfies FlowConfig;
