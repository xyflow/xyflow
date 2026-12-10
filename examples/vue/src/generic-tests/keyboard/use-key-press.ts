import KeyPressNode from './components/KeyPressNode.vue';

export default {
  flowProps: {
    nodeTypes: { keyPress: KeyPressNode },
    defaultViewport: { x: 0, y: 0, zoom: 1 },
    nodes: [{ id: 'probe', type: 'keyPress', data: {}, position: { x: 0, y: 0 }, selectable: false, draggable: false }],
    edges: [],
  },
} satisfies FlowConfig;
