export default {
  flowProps: {
    nodesDraggable: false,
    nodesConnectable: false,
    elementsSelectable: false,
    zoomOnScroll: false,
    zoomOnDoubleClick: false,
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 'a', data: { label: 'a' }, position: { x: 100, y: 100 } },
      { id: 'b', data: { label: 'b' }, position: { x: 400, y: 300 } },
    ],
    edges: [{ id: 'ab', source: 'a', target: 'b' }],
  },
} satisfies FlowConfig;
