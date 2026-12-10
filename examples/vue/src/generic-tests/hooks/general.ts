import HooksNode from './components/HooksNode.vue';

export default {
  flowProps: {
    nodeTypes: { hooks: HooksNode },
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    // start dragging immediately, so a dragged node moves by exactly the pointer movement
    nodeDragThreshold: 0,
    nodes: [
      {
        id: 'probe',
        type: 'hooks',
        data: {},
        position: { x: 0, y: 0 },
        selectable: false,
        draggable: false,
        style: { pointerEvents: 'all' },
      },
      { id: 'a', data: { label: 'a' }, position: { x: 100, y: 300 } },
      { id: 'b', data: { label: 'b' }, position: { x: 300, y: 300 } },
    ],
    edges: [{ id: 'ab', source: 'a', target: 'b' }],
  },
} satisfies FlowConfig;
