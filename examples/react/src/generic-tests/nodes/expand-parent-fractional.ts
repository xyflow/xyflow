import expansion from './expand-parent';

export default {
  flowProps: {
    ...expansion.flowProps,
    defaultViewport: { x: -250, y: -250, zoom: 1.5 },
    autoPanOnNodeDrag: false,
    nodeDragThreshold: 0,
  },
} satisfies FlowConfig;
