import TouchResizeNode from './components/TouchResizeNode.vue';

export default {
  flowProps: {
    nodeTypes: { touchResize: TouchResizeNode },
    nodes: [
      {
        id: 'resizable',
        type: 'touchResize',
        data: {},
        position: { x: 100, y: 100 },
        width: 100,
        height: 60,
      },
    ],
    edges: [],
  },
} satisfies FlowConfig;
