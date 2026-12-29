export default {
  flowProps: {
    nodes: [
      { id: 'first', data: { label: 'first' }, position: { x: 0, y: 0 } },
      {
        id: 'parent',
        type: 'group',
        data: {},
        position: { x: 2000, y: 1500 },
        focusable: false,
        style: { width: '300px', height: '200px' },
      },
      { id: 'child', parentId: 'parent', data: { label: 'child' }, position: { x: 50, y: 60 } },
    ],
    edges: [],
  },
} satisfies FlowConfig;
