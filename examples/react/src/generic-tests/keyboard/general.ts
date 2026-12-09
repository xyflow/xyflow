export default {
  flowProps: {
    fitView: true,
    selectionKeyCode: 'Shift',
    multiSelectionKeyCode: 'Alt',
    zoomOnScroll: false,
    zoomActivationKeyCode: 'Meta',
    nodes: [
      { id: 'a', data: { label: 'a' }, position: { x: 0, y: 0 } },
      { id: 'b', data: { label: 'b' }, position: { x: 200, y: 0 } },
    ],
    edges: [{ id: 'ab', source: 'a', target: 'b' }],
  },
} satisfies FlowConfig;
