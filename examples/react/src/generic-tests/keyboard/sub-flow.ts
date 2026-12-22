export default {
  flowProps: {
    fitView: true,
    // children are listed before their parents on purpose, the order must not matter
    nodes: [
      { id: 'child', parentId: 'parent', data: { label: 'child' }, position: { x: 50, y: 60 }, selected: true },
      {
        id: 'parent',
        type: 'group',
        data: {},
        position: { x: 0, y: 0 },
        style: { width: '300px', height: '200px' },
        selected: true,
      },
      {
        id: 'locked-child',
        parentId: 'locked-parent',
        data: { label: 'locked-child' },
        position: { x: 50, y: 60 },
        selected: true,
      },
      {
        id: 'locked-parent',
        type: 'group',
        data: {},
        position: { x: 400, y: 0 },
        style: { width: '300px', height: '200px' },
        selected: true,
        draggable: false,
      },
    ],
    edges: [],
  },
} satisfies FlowConfig;
