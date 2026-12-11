import type { Edge, Node, State } from '../types';
import { ConnectionLineType, ConnectionMode, defaultAriaLabelConfig, infiniteExtent, initialConnection, isMacOs, PanOnScrollMode, SelectionMode } from '@xyflow/system';

import { createHooks } from './hooks';

export function useState<NodeType extends Node = Node, EdgeType extends Edge = Edge>(): State<NodeType, EdgeType> {
  return {
    vueFlowRef: null,
    viewportRef: null,
    nodes: [],
    edges: [],
    nodeLookup: new Map(),
    parentLookup: new Map(),
    edgeLookup: new Map(),
    connectionLookup: new Map(),
    nodeTypes: {},
    edgeTypes: {},

    dimensions: {
      width: 0,
      height: 0,
    },
    transform: [0, 0, 1],

    panZoom: null,

    minZoom: 0.5,
    maxZoom: 2,

    translateExtent: infiniteExtent,
    nodeExtent: infiniteExtent,
    nodeOrigin: [0, 0],

    selectionMode: SelectionMode.Full,
    paneDragging: false,
    preventScrolling: true,
    zoomOnScroll: true,
    zoomOnPinch: true,
    zoomOnDoubleClick: true,
    panOnScroll: false,
    panOnScrollSpeed: 0.5,
    panOnScrollMode: PanOnScrollMode.Free,
    paneDragThreshold: 1,
    panOnDrag: true,
    reconnectRadius: 10,
    onlyRenderVisibleElements: false,
    defaultViewport: { x: 0, y: 0, zoom: 1 },

    nodesSelectionActive: false,
    userSelectionActive: false,

    userSelectionRect: null,

    defaultMarkerColor: '#b1b1b7',
    connectionLineType: ConnectionLineType.Bezier,
    connectionLineStyle: {},
    connectionLineContainerStyle: {},
    connectionLineClass: '',
    connectionLineMarkerStart: undefined,
    connectionLineMarkerEnd: undefined,
    connectionMode: ConnectionMode.Strict,
    connection: initialConnection,
    connectionClickStartHandle: null,
    connectionRadius: 20,
    connectionDragThreshold: 1,
    connectOnClick: true,
    isValidConnection: null,
    onBeforeDelete: null,

    snapGrid: [15, 15],
    snapToGrid: false,

    edgesReconnectable: true,
    edgesFocusable: true,
    nodesFocusable: true,
    nodesConnectable: true,
    nodesDraggable: true,
    nodeDragThreshold: 1,
    elementsSelectable: true,
    selectNodesOnDrag: true,
    multiSelectionActive: false,
    selectionKeyCode: 'Shift',
    selectionOnDrag: false,
    multiSelectionKeyCode: isMacOs() ? 'Meta' : 'Control',
    zoomActivationKeyCode: isMacOs() ? 'Meta' : 'Control',
    deleteKeyCode: 'Backspace',
    panActivationKeyCode: 'Space',

    hooks: createHooks(),

    fitViewOnInit: false,
    fitViewOnInitDone: false,
    fitViewQueued: false,

    noDragClassName: 'nodrag',
    noWheelClassName: 'nowheel',
    noPanClassName: 'nopan',
    defaultEdgeOptions: undefined,
    elevateEdgesOnSelect: true,
    elevateNodesOnSelect: true,
    zIndexMode: 'basic',

    autoPanOnNodeDrag: true,
    autoPanOnConnect: true,
    autoPanOnNodeFocus: true,
    autoPanOnEdgeFocus: true,
    autoPanOnSelection: true,
    autoPanSpeed: 15,

    disableKeyboardA11y: false,
    ariaLabelConfig: defaultAriaLabelConfig,
    ariaLiveMessage: '',
    debug: false,
  };
}
