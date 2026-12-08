export default {
  flowProps: {
    onlyRenderVisibleElements: true,
    minZoom: 0.1,
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 'visible', data: { label: 'visible' }, position: { x: 100, y: 100 } },
      { id: 'hidden', data: { label: 'hidden' }, position: { x: 3000, y: 3000 } },
    ],
    edges: [],
  },
} satisfies FlowConfig;
