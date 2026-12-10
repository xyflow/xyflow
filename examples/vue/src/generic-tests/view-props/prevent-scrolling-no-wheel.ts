export default {
  // makes the page itself scrollable, with an overscroll-behavior root (see #6199)
  css: 'html { overscroll-behavior-y: none; } body::after { content: ""; display: block; height: 2000px; }',
  flowProps: {
    preventScrolling: false,
    zoomOnScroll: false,
    zoomOnPinch: false,
    panOnScroll: false,
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [{ id: '1', data: { label: '1' }, position: { x: 100, y: 100 } }],
    edges: [],
  },
} satisfies FlowConfig;
