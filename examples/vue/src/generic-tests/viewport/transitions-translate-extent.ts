import ViewportTransitionsNode from './components/ViewportTransitionsNode.vue';

export default {
  flowProps: {
    translateExtent: [
      [0, 0],
      [400, 300],
    ],
    nodeTypes: {
      ViewportTransitionsNode,
    },
    nodes: [
      {
        id: 'transitions',
        type: 'ViewportTransitionsNode',
        data: {},
        position: { x: 0, y: 0 },
      },
    ],
    edges: [],
  },
} satisfies FlowConfig;
