import ExpansionObserver from './components/ExpansionObserver.vue';

export default {
  flowProps: {
    nodeTypes: { ExpansionObserver },
    nodes: [
      {
        id: 'outer',
        type: 'group',
        position: { x: 450, y: 450 },
        origin: [0.5, 0.5],
        width: 300,
        height: 300,
        data: {},
      },
      {
        id: 'parent',
        parentId: 'outer',
        type: 'group',
        position: { x: 125, y: 125 },
        origin: [0.5, 0.5],
        width: 150,
        height: 150,
        expandParent: true,
        data: {},
      },
      {
        id: 'child',
        type: 'ExpansionObserver',
        parentId: 'parent',
        position: { x: 48, y: 72 },
        origin: [0.2, 0.8],
        width: 40,
        height: 40,
        style: { padding: 0 },
        expandParent: true,
        data: { label: 'Drag' },
      },
      {
        id: 'sibling',
        parentId: 'parent',
        position: { x: 10, y: 10 },
        width: 20,
        height: 20,
        style: { padding: 0 },
        data: { label: '' },
      },
    ],
    edges: [],
  },
} satisfies FlowConfig;
