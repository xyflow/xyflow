import { drag } from 'd3-drag';
import { select, type Selection } from 'd3-selection';

import {
  calcAutoPan,
  getEventPosition,
  getPointerPosition,
  isTouchEvent,
  isMouseEvent,
  calculateNodePosition,
  snapPosition,
  getInternalNodesBounds,
  rectToBox,
  getNodeExtent,
} from '../utils';
import { calculateSnapOffset, getDragItems, getEventHandlerParams, hasSelector, getDragItemExtent } from './utils';
import type {
  NodeBase,
  NodeDragItem,
  UseDragEvent,
  XYPosition,
  EdgeBase,
  CoordinateExtent,
  NodeOrigin,
  OnError,
  SnapGrid,
  Transform,
  PanBy,
  OnSelectionDrag,
  UpdateNodePositions,
  InternalNodeBase,
  NodeLookup,
} from '../types';

export type OnDrag<NodeType extends NodeBase = NodeBase> = (
  event: MouseEvent | TouchEvent,
  dragItems: Map<string, NodeDragItem>,
  node: NodeType,
  nodes: NodeType[]
) => void;

type OnNodeDrag<NodeType extends NodeBase = NodeBase> = (
  e: MouseEvent | TouchEvent,
  node: NodeType,
  nodes: NodeType[]
) => void | undefined;

type FlowGraph<NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase> = {
  nodes: NodeType[];
  edges: EdgeType[];
};

type StoreItems<NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase> = {
  nodes: NodeType[];
  nodeLookup: Map<string, InternalNodeBase<NodeType>>;
  edges: EdgeType[];
  nodeExtent: CoordinateExtent;
  snapGrid: SnapGrid;
  snapToGrid: boolean;
  nodeOrigin: NodeOrigin;
  multiSelectionActive: boolean;
  domNode?: Element | null;
  transform: Transform;
  autoPanOnNodeDrag: boolean;
  nodesDraggable: boolean;
  selectNodesOnDrag: boolean;
  nodeDragThreshold: number;
  panBy: PanBy;
  unselectNodesAndEdges: (params?: Partial<FlowGraph<NodeType, EdgeType>>) => void;
  onError?: OnError;
  onNodeDragStart?: OnNodeDrag<NodeType>;
  onNodeDrag?: OnNodeDrag<NodeType>;
  onNodeDragStop?: OnNodeDrag<NodeType>;
  onSelectionDragStart?: OnSelectionDrag<NodeType>;
  onSelectionDrag?: OnSelectionDrag<NodeType>;
  onSelectionDragStop?: OnSelectionDrag<NodeType>;
  updateNodePositions: UpdateNodePositions<InternalNodeBase<NodeType>>;
  autoPanSpeed?: number;
};

export type XYDragParams<NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase> = {
  getStoreItems: () => StoreItems<NodeType, EdgeType>;
  onDragStart?: OnDrag<NodeType>;
  onDrag?: OnDrag<NodeType>;
  onDragStop?: OnDrag<NodeType>;
  onNodeMouseDown?: (id: string) => void;
  autoPanSpeed?: number;
};

export type XYDragInstance = {
  update: (params: DragUpdateParams) => void;
  destroy: () => void;
};

export type DragUpdateParams = {
  noDragClassName?: string;
  handleSelector?: string;
  isSelectable?: boolean;
  nodeId?: string;
  domNode: Element;
};

type AutoPanLoop = { frameId?: number };

export function XYDrag<NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase>({
  onNodeMouseDown,
  getStoreItems,
  onDragStart,
  onDrag,
  onDragStop,
}: XYDragParams<NodeType, EdgeType>): XYDragInstance {
  let lastPos: { x: number | null; y: number | null } = { x: null, y: null };
  let dragItems = new Map<string, NodeDragItem>();
  let autoPanLoop: AutoPanLoop | null = null;
  let mousePosition: XYPosition = { x: 0, y: 0 };
  let initialMousePosition: XYPosition = { x: 0, y: 0 };
  let containerBounds: DOMRect | null = null;
  let dragStarted = false;
  let d3Selection: Selection<Element, unknown, null, undefined> | null = null;
  let abortDrag = false; // prevents unintentional dragging on multitouch
  let nodePositionsChanged = false;
  // we store the last drag event to be able to use it in the update function
  let dragEvent: MouseEvent | TouchEvent | null = null;
  // the current `update` params, read by the drag behaviour below on every event
  let noDragClassName: string | undefined;
  let handleSelector: string | undefined;
  let isSelectable: boolean | undefined;
  let nodeId: string | undefined;
  let domNode: Element | undefined;
  // removes the window blur listener of the active mouse drag gesture
  let removeWindowBlurListener: (() => void) | null = null;

  function stopAutoPan() {
    if (autoPanLoop?.frameId !== undefined) {
      cancelAnimationFrame(autoPanLoop.frameId);
    }
    autoPanLoop = null;
  }

  function draggedNodesRemoved(nodeLookup: NodeLookup) {
    if (nodeId) {
      return !nodeLookup.has(nodeId);
    }

    if (!dragStarted || dragItems.size === 0) {
      return false;
    }

    for (const id of dragItems.keys()) {
      if (nodeLookup.has(id)) {
        return false;
      }
    }

    return true;
  }

  /*
   * Suppresses the click that the browser dispatches right after a drag that moved nodes.
   * The listener sits on the window in the capture phase so it also catches clicks that are
   * dispatched to a common ancestor (e.g. the pane) when the pointer is released outside of the node.
   * It is removed in the next task, after the click has been dispatched (same approach as d3-drag).
   */
  function preventNextClick(sourceEvent: MouseEvent | TouchEvent) {
    const view = sourceEvent.view ?? window;
    const suppressClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    view.addEventListener('click', suppressClick, { capture: true });
    setTimeout(() => view.removeEventListener('click', suppressClick, { capture: true }), 0);
  }

  /*
   * d3-drag ends a mouse gesture on a window mouseup. If the window loses focus mid-drag (e.g. alt+tab and
   * releasing the mouse in another app), that mouseup never arrives and the nodes keep following the cursor.
   * On blur we dispatch a mouseup on the same window, so d3-drag runs its normal cleanup and calls our end handler.
   */
  function listenForWindowBlur(sourceEvent: MouseEvent) {
    removeWindowBlurListener?.();

    const view = sourceEvent.view ?? window;
    const onBlur = () => {
      const lastEvent = dragEvent && isMouseEvent(dragEvent) ? dragEvent : sourceEvent;

      view.dispatchEvent(
        new MouseEvent('mouseup', {
          view,
          bubbles: true,
          cancelable: true,
          clientX: lastEvent.clientX,
          clientY: lastEvent.clientY,
          screenX: lastEvent.screenX,
          screenY: lastEvent.screenY,
        })
      );
    };

    view.addEventListener('blur', onBlur);
    removeWindowBlurListener = () => {
      view.removeEventListener('blur', onBlur);
      removeWindowBlurListener = null;
    };
  }

  function updateNodes({ x, y }: XYPosition) {
    const {
      nodeLookup,
      nodeExtent,
      snapGrid,
      snapToGrid,
      nodeOrigin,
      onNodeDrag,
      onSelectionDrag,
      onError,
      updateNodePositions,
    } = getStoreItems();

    lastPos = { x, y };
    let hasChange = false;

    const isMultiDrag = dragItems.size > 1;
    const nodesBox = isMultiDrag && nodeExtent ? rectToBox(getInternalNodesBounds(dragItems)) : null;
    const multiDragSnapOffset =
      isMultiDrag && snapToGrid
        ? calculateSnapOffset({
            dragItems,
            snapGrid,
            x,
            y,
          })
        : null;

    for (const [id, dragItem] of dragItems) {
      /*
       * if the node is not in the nodeLookup anymore, it was probably deleted while dragging
       */
      if (!nodeLookup.has(id)) {
        continue;
      }

      let nextPosition = { x: x - dragItem.distance.x, y: y - dragItem.distance.y };
      if (snapToGrid) {
        nextPosition = multiDragSnapOffset
          ? {
              x: Math.round(nextPosition.x + multiDragSnapOffset.x),
              y: Math.round(nextPosition.y + multiDragSnapOffset.y),
            }
          : snapPosition(nextPosition, snapGrid);
      }

      const adjustedNodeExtent = getDragItemExtent(dragItem, nodesBox, nodeExtent);

      const { position, positionAbsolute } = calculateNodePosition({
        nodeId: id,
        nextPosition,
        nodeLookup,
        nodeExtent: adjustedNodeExtent ? adjustedNodeExtent : nodeExtent,
        nodeOrigin,
        onError,
      });

      // we want to make sure that we only fire a change event when there is a change
      hasChange = hasChange || dragItem.position.x !== position.x || dragItem.position.y !== position.y;

      dragItem.position = position;
      dragItem.internals.positionAbsolute = positionAbsolute;
    }

    nodePositionsChanged = nodePositionsChanged || hasChange;

    if (!hasChange) {
      return;
    }

    updateNodePositions(dragItems, true);

    if (dragEvent && (onDrag || onNodeDrag || (!nodeId && onSelectionDrag))) {
      const [currentNode, currentNodes] = getEventHandlerParams({
        nodeId,
        dragItems,
        nodeLookup,
      });

      onDrag?.(dragEvent, dragItems, currentNode, currentNodes);
      onNodeDrag?.(dragEvent, currentNode, currentNodes);

      if (!nodeId) {
        onSelectionDrag?.(dragEvent, currentNodes);
      }
    }
  }

  function constrainAutoPan(movement: number[]) {
    const [xMovement, yMovement] = movement;
    if (!xMovement && !yMovement) {
      return movement;
    }

    const { nodeLookup, nodeExtent } = getStoreItems();
    const nodesBox = dragItems.size > 1 && nodeExtent ? rectToBox(getInternalNodesBounds(dragItems)) : null;

    let canPanX = !xMovement;
    let canPanY = !yMovement;

    for (const [id, dragItem] of dragItems) {
      if (!nodeLookup.has(id)) continue; // deleted mid-drag, same as updateNodes

      const extent = getNodeExtent(dragItem, nodeLookup, getDragItemExtent(dragItem, nodesBox, nodeExtent));
      if (!extent) return movement; // this node is unbounded, so panning always moves it

      const { x, y } = dragItem.internals.positionAbsolute;
      const { width, height } = dragItem.measured;

      canPanX ||= xMovement > 0 ? x > extent[0][0] : x < extent[1][0] - width;
      canPanY ||= yMovement > 0 ? y > extent[0][1] : y < extent[1][1] - height;

      if (canPanX && canPanY) break;
    }

    return [canPanX ? xMovement : 0, canPanY ? yMovement : 0];
  }

  async function autoPan(loop: AutoPanLoop) {
    const { transform, panBy, autoPanSpeed, autoPanOnNodeDrag } = getStoreItems();

    if (!containerBounds || !autoPanOnNodeDrag) {
      stopAutoPan();
      return;
    }

    const [xMovement, yMovement] = constrainAutoPan(calcAutoPan(mousePosition, containerBounds, autoPanSpeed));

    if (xMovement !== 0 || yMovement !== 0) {
      lastPos.x = (lastPos.x ?? 0) - xMovement / transform[2];
      lastPos.y = (lastPos.y ?? 0) - yMovement / transform[2];

      if ((await panBy({ x: xMovement, y: yMovement })) && autoPanLoop === loop) {
        updateNodes(lastPos as XYPosition);
      }
    }

    if (autoPanLoop === loop) {
      loop.frameId = requestAnimationFrame(() => {
        void autoPan(loop);
      });
    }
  }

  function startDrag(event: UseDragEvent) {
    const {
      nodeLookup,
      multiSelectionActive,
      nodesDraggable,
      transform,
      snapGrid,
      snapToGrid,
      selectNodesOnDrag,
      onNodeDragStart,
      onSelectionDragStart,
      unselectNodesAndEdges,
    } = getStoreItems();

    dragStarted = true;

    // if a node is being dragged that is not currently selected, we only want to drag that node and not the rest of the selection
    const isUnselectedNodeDrag = !!nodeId && !multiSelectionActive && !nodeLookup.get(nodeId)?.selected;

    if ((!selectNodesOnDrag || !isSelectable) && !multiSelectionActive && nodeId) {
      if (!nodeLookup.get(nodeId)?.selected) {
        // we need to reset selected nodes when selectNodesOnDrag=false
        unselectNodesAndEdges();
      }
    }

    if (isSelectable && selectNodesOnDrag && nodeId) {
      onNodeMouseDown?.(nodeId);
    }

    const pointerPos = getPointerPosition(event.sourceEvent, {
      transform,
      snapGrid,
      snapToGrid,
      containerBounds,
    });
    lastPos = pointerPos;
    dragItems = getDragItems(nodeLookup, nodesDraggable, pointerPos, nodeId, isUnselectedNodeDrag);

    if (dragItems.size > 0 && (onDragStart || onNodeDragStart || (!nodeId && onSelectionDragStart))) {
      const [currentNode, currentNodes] = getEventHandlerParams({
        nodeId,
        dragItems,
        nodeLookup,
      });

      onDragStart?.(event.sourceEvent, dragItems, currentNode, currentNodes);
      onNodeDragStart?.(event.sourceEvent, currentNode, currentNodes);

      if (!nodeId) {
        onSelectionDragStart?.(event.sourceEvent, currentNodes);
      }
    }
  }

  const d3DragInstance = drag()
    .clickDistance(Infinity)
    .on('start', (event: UseDragEvent) => {
      const { domNode, nodeDragThreshold, transform, snapGrid, snapToGrid } = getStoreItems();
      containerBounds = domNode?.getBoundingClientRect() || null;
      dragStarted = false;
      stopAutoPan();
      abortDrag = false;
      nodePositionsChanged = false;
      dragEvent = event.sourceEvent;

      if (event.sourceEvent.type === 'mousedown') {
        listenForWindowBlur(event.sourceEvent as MouseEvent);
      }

      if (nodeDragThreshold === 0) {
        startDrag(event);
      }

      const pointerPos = getPointerPosition(event.sourceEvent, { transform, snapGrid, snapToGrid, containerBounds });
      lastPos = pointerPos;
      mousePosition = getEventPosition(event.sourceEvent, containerBounds!);
      initialMousePosition = mousePosition;
    })
    .on('drag', (event: UseDragEvent) => {
      const { autoPanOnNodeDrag, transform, snapGrid, snapToGrid, nodeDragThreshold, nodeLookup } = getStoreItems();
      dragEvent = event.sourceEvent;
      const pointerPos = getPointerPosition(dragEvent, { transform, snapGrid, snapToGrid, containerBounds });

      if (
        (isTouchEvent(dragEvent) && dragEvent.type === 'touchmove' && dragEvent.touches.length > 1) ||
        // if user deletes the dragged nodes, we need to abort the drag to prevent errors
        draggedNodesRemoved(nodeLookup)
      ) {
        abortDrag = true;
      }

      if (abortDrag) {
        stopAutoPan();
        return;
      }

      if (!autoPanLoop && autoPanOnNodeDrag && dragStarted) {
        autoPanLoop = {};
        void autoPan(autoPanLoop);
      }

      if (!dragStarted) {
        // Calculate distance in client coordinates for consistent drag threshold behavior across zoom levels
        const currentMousePosition = getEventPosition(event.sourceEvent, containerBounds!);
        const dx = currentMousePosition.x - initialMousePosition.x;
        const dy = currentMousePosition.y - initialMousePosition.y;
        const distance = Math.hypot(dx, dy);

        if (distance > nodeDragThreshold) {
          startDrag(event);
        }
      }

      // skip events without movement
      if ((lastPos.x !== pointerPos.xSnapped || lastPos.y !== pointerPos.ySnapped) && dragItems && dragStarted) {
        mousePosition = getEventPosition(dragEvent, containerBounds!);
        updateNodes(pointerPos);
      }
    })
    .on('end', (event: UseDragEvent) => {
      removeWindowBlurListener?.();

      // when released outside of the node, the browser dispatches the click to a common ancestor (e.g. the pane)
      // use the event path because the window listener sees the shadow host as the target
      const target = event.sourceEvent.target as globalThis.Node | null;
      const releasedOutside =
        !domNode || !(event.sourceEvent.composedPath?.().includes(domNode) ?? domNode.contains(target));

      if (releasedOutside || nodePositionsChanged) {
        preventNextClick(event.sourceEvent);
      }

      const wasDragging = dragStarted;
      const canceled = abortDrag || (wasDragging && draggedNodesRemoved(getStoreItems().nodeLookup));
      dragStarted = false;
      stopAutoPan();

      if (!wasDragging || canceled) {
        if (canceled && dragItems.size > 0) {
          getStoreItems().updateNodePositions(dragItems, false);
        }
        return;
      }

      if (dragItems.size > 0) {
        const { nodeLookup, updateNodePositions, onNodeDragStop, onSelectionDragStop } = getStoreItems();

        if (nodePositionsChanged) {
          updateNodePositions(dragItems, false);
          nodePositionsChanged = false;
        }

        if (onDragStop || onNodeDragStop || (!nodeId && onSelectionDragStop)) {
          const [currentNode, currentNodes] = getEventHandlerParams({
            nodeId,
            dragItems,
            nodeLookup,
            dragging: false,
          });

          onDragStop?.(event.sourceEvent, dragItems, currentNode, currentNodes);
          onNodeDragStop?.(event.sourceEvent, currentNode, currentNodes);

          if (!nodeId) {
            onSelectionDragStop?.(event.sourceEvent, currentNodes);
          }
        }
      }
    })
    .filter((event: MouseEvent) => {
      const target = event.target;
      const boundNode = domNode;

      if (!boundNode) {
        return false;
      }

      const isDraggable =
        !event.button &&
        (!noDragClassName || !hasSelector(target, `.${noDragClassName}`, boundNode)) &&
        (!handleSelector || hasSelector(target, handleSelector, boundNode));

      return isDraggable;
    });

  // public functions
  function update(params: DragUpdateParams) {
    noDragClassName = params.noDragClassName;
    handleSelector = params.handleSelector;
    isSelectable = params.isSelectable;
    nodeId = params.nodeId;

    // re-binding would drop a running touch drag: d3 keeps the listeners of a touch gesture on the element
    if (params.domNode === domNode) {
      return;
    }

    domNode = params.domNode;

    if (d3Selection) {
      stopAutoPan();
      d3Selection.on('.drag', null);
    }

    d3Selection = select(domNode);
    d3Selection.call(d3DragInstance);
  }

  function destroy() {
    removeWindowBlurListener?.();
    stopAutoPan();
    d3Selection?.on('.drag', null);
    d3Selection = null;
    domNode = undefined;
  }

  return {
    update,
    destroy,
  };
}
