import { drag } from 'd3-drag';
import { select } from 'd3-selection';

import { getControlDirection, getDimensionsAfterResize, getResizeDirection } from './utils';
import { getPointerPosition, isCoordinateExtent } from '../utils';
import type {
  CoordinateExtent,
  InternalNodeBase,
  NodeBase,
  NodeLookup,
  NodeOrigin,
  Transform,
  XYPosition,
} from '../types';
import type {
  OnResize,
  OnResizeEnd,
  OnResizeStart,
  ResizeDragEvent,
  ShouldResize,
  ControlPosition,
  ResizeControlDirection,
} from './types';

const initPrevValues = { width: 0, height: 0, x: 0, y: 0 };

const initStartValues = {
  ...initPrevValues,
  pointerX: 0,
  pointerY: 0,
  aspectRatio: 1,
};

export type XYResizerChange = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
};

export type XYResizerChildChange = {
  id: string;
  position: XYPosition;
  extent?: NodeBase['extent'];
};

type XYResizerParams = {
  domNode: HTMLDivElement;
  nodeId: string;
  getStoreItems: () => {
    nodeLookup: NodeLookup;
    transform: Transform;
    snapGrid?: [number, number];
    snapToGrid: boolean;
    nodeOrigin: NodeOrigin;
    nodeExtent?: CoordinateExtent;
    paneDomNode: HTMLDivElement | null;
  };
  onChange: (changes: XYResizerChange, childChanges: XYResizerChildChange[]) => void;
  onEnd?: (change: Required<XYResizerChange>) => void;
};

type XYResizerUpdateParams = {
  controlPosition: ControlPosition;
  boundaries: {
    minWidth: number;
    minHeight: number;
    maxWidth: number;
    maxHeight: number;
  };
  keepAspectRatio: boolean;
  resizeDirection?: ResizeControlDirection;
  onResizeStart: OnResizeStart | undefined;
  onResize: OnResize | undefined;
  onResizeEnd: OnResizeEnd | undefined;
  shouldResize: ShouldResize | undefined;
};

export type XYResizerInstance = {
  update: (params: XYResizerUpdateParams) => void;
  destroy: () => void;
};

function nodeToChildExtent(
  child: InternalNodeBase,
  parent: InternalNodeBase,
  parentPosition: XYPosition
): CoordinateExtent {
  const x = parentPosition.x + child.internals.positionAbsolute.x - parent.internals.positionAbsolute.x;
  const y = parentPosition.y + child.internals.positionAbsolute.y - parent.internals.positionAbsolute.y;
  const width = child.measured.width ?? 0;
  const height = child.measured.height ?? 0;

  return [
    [x, y],
    [x + width, y + height],
  ];
}

// nodeExtent is in flow coordinates, but the resizer works with positions relative to the parent
function toRelativeExtent(extent: CoordinateExtent, parent?: InternalNodeBase): CoordinateExtent {
  const { x, y } = parent?.internals.positionAbsolute ?? { x: 0, y: 0 };

  return [
    [extent[0][0] - x, extent[0][1] - y],
    [extent[1][0] - x, extent[1][1] - y],
  ];
}

export function XYResizer({ domNode, nodeId, getStoreItems, onChange, onEnd }: XYResizerParams): XYResizerInstance {
  const selection = select(domNode);

  let params = {
    controlDirection: getControlDirection('bottom-right'),
    boundaries: {
      minWidth: 0,
      minHeight: 0,
      maxWidth: Number.MAX_VALUE,
      maxHeight: Number.MAX_VALUE,
    },
    resizeDirection: undefined as ResizeControlDirection | undefined,
    keepAspectRatio: false,
  };

  function update({
    controlPosition,
    boundaries,
    keepAspectRatio,
    resizeDirection,
    onResizeStart,
    onResize,
    onResizeEnd,
    shouldResize,
  }: XYResizerUpdateParams) {
    let prevValues = { ...initPrevValues };
    let startValues = { ...initStartValues };

    params = {
      boundaries,
      resizeDirection,
      keepAspectRatio,
      controlDirection: getControlDirection(controlPosition),
    };

    let node: InternalNodeBase | undefined = undefined;
    let containerBounds: DOMRect | null = null;
    let childNodes: XYResizerChildChange[] = [];
    let parentNode: InternalNodeBase | undefined = undefined; // Needed to fix expandParent
    let nodeExtent: CoordinateExtent | undefined = undefined;
    let childExtent: CoordinateExtent | undefined = undefined;

    const dragHandler = drag<HTMLDivElement, unknown>()
      .on('start', (event: ResizeDragEvent) => {
        const { nodeLookup, transform, snapGrid, snapToGrid, nodeOrigin, paneDomNode } = getStoreItems();
        node = nodeLookup.get(nodeId);

        if (!node) {
          return;
        }

        containerBounds = paneDomNode?.getBoundingClientRect() ?? null;
        const { xSnapped, ySnapped } = getPointerPosition(event.sourceEvent, {
          transform,
          snapGrid,
          snapToGrid,
          containerBounds,
        });

        const width = node.measured.width ?? 0;
        const height = node.measured.height ?? 0;
        const origin = node.origin ?? nodeOrigin;
        const parentPosition = node.parentId ? nodeLookup.get(node.parentId)?.internals.positionAbsolute : undefined;

        // node.position can lie outside of the node's extent, but the node is drawn at the clamped
        // positionAbsolute. We derive the start position from it, so the resizer works with the
        // position the user actually sees.
        prevValues = {
          width,
          height,
          x: node.internals.positionAbsolute.x - (parentPosition?.x ?? 0) + origin[0] * width,
          y: node.internals.positionAbsolute.y - (parentPosition?.y ?? 0) + origin[1] * height,
        };

        startValues = {
          ...prevValues,
          pointerX: xSnapped,
          pointerY: ySnapped,
          aspectRatio: prevValues.width / prevValues.height,
        };

        parentNode = undefined;

        nodeExtent = isCoordinateExtent(node.extent) ? node.extent : undefined;

        if (node.parentId && (node.extent === 'parent' || node.expandParent)) {
          parentNode = nodeLookup.get(node.parentId);
        }

        if (parentNode && node.extent === 'parent') {
          nodeExtent = [
            [0, 0],
            [parentNode.measured.width!, parentNode.measured.height!],
          ];
        }

        /*
         * Collect all child nodes to correct their relative positions when top/left changes
         * Determine largest minimal extent the parent node is allowed to resize to
         */
        childNodes = [];
        childExtent = undefined;

        for (const [childId, child] of nodeLookup) {
          if (child.parentId === nodeId) {
            childNodes.push({
              id: childId,
              position: { ...child.position },
              extent: child.extent,
            });

            if (child.extent === 'parent' || child.expandParent) {
              const extent = nodeToChildExtent(child, node, prevValues);

              if (childExtent) {
                childExtent = [
                  [Math.min(extent[0][0], childExtent[0][0]), Math.min(extent[0][1], childExtent[0][1])],
                  [Math.max(extent[1][0], childExtent[1][0]), Math.max(extent[1][1], childExtent[1][1])],
                ];
              } else {
                childExtent = extent;
              }
            }
          }
        }

        onResizeStart?.(event, { ...prevValues });
      })
      .on('drag', (event: ResizeDragEvent) => {
        const {
          nodeLookup,
          transform,
          snapGrid,
          snapToGrid,
          nodeOrigin: storeNodeOrigin,
          nodeExtent: flowExtent,
        } = getStoreItems();
        const pointerPosition = getPointerPosition(event.sourceEvent, {
          transform,
          snapGrid,
          snapToGrid,
          containerBounds,
        });

        const childChanges: XYResizerChildChange[] = [];

        if (!node) {
          return;
        }

        const { x: prevX, y: prevY, width: prevWidth, height: prevHeight } = prevValues;
        const change: XYResizerChange = {};
        const nodeOrigin = node.origin ?? storeNodeOrigin;

        // computed on every drag, because the parent can move while an expandParent child is resized
        const extent = nodeExtent ?? (flowExtent && toRelativeExtent(flowExtent, nodeLookup.get(node.parentId ?? '')));

        const { width, height, x, y } = getDimensionsAfterResize(
          startValues,
          params.controlDirection,
          pointerPosition,
          params.boundaries,
          params.keepAspectRatio,
          nodeOrigin,
          extent,
          childExtent
        );

        const isWidthChange = width !== prevWidth;
        const isHeightChange = height !== prevHeight;

        const isXPosChange = x !== prevX && isWidthChange;
        const isYPosChange = y !== prevY && isHeightChange;

        if (!isXPosChange && !isYPosChange && !isWidthChange && !isHeightChange) {
          return;
        }

        const lastValid = {
          prevValues: { ...prevValues },
          startX: startValues.x,
          startY: startValues.y,
          childNodes: childNodes.map((child) => ({
            ...child,
            position: { ...child.position },
          })),
        };

        if (isXPosChange || isYPosChange || nodeOrigin[0] === 1 || nodeOrigin[1] === 1) {
          change.x = isXPosChange ? x : prevValues.x;
          change.y = isYPosChange ? y : prevValues.y;

          prevValues.x = change.x;
          prevValues.y = change.y;

          /*
           * when top/left changes, correct the relative positions of child nodes
           * so that they stay in the same position
           */
          if (childNodes.length > 0) {
            const xChange = x - prevX;
            const yChange = y - prevY;

            for (const childNode of childNodes) {
              childNode.position = {
                x: childNode.position.x - xChange + nodeOrigin[0] * (width - prevWidth),
                y: childNode.position.y - yChange + nodeOrigin[1] * (height - prevHeight),
              };
              childChanges.push(childNode);
            }
          }
        }

        if (isWidthChange || isHeightChange) {
          change.width =
            isWidthChange && (!params.resizeDirection || params.resizeDirection === 'horizontal')
              ? width
              : prevValues.width;
          change.height =
            isHeightChange && (!params.resizeDirection || params.resizeDirection === 'vertical')
              ? height
              : prevValues.height;
          prevValues.width = change.width;
          prevValues.height = change.height;
        }

        // Fix expandParent when resizing from top/left
        if (parentNode && node.expandParent) {
          const xLimit = nodeOrigin[0] * (change.width ?? 0);
          if (change.x && change.x < xLimit) {
            prevValues.x = xLimit;
            startValues.x = startValues.x - (change.x - xLimit);
          }

          const yLimit = nodeOrigin[1] * (change.height ?? 0);
          if (change.y && change.y < yLimit) {
            prevValues.y = yLimit;
            startValues.y = startValues.y - (change.y - yLimit);
          }
        }

        const direction = getResizeDirection({
          width: prevValues.width,
          prevWidth,
          height: prevValues.height,
          prevHeight,
          affectsX: params.controlDirection.affectsX,
          affectsY: params.controlDirection.affectsY,
        });

        const nextValues = { ...prevValues, direction };

        const callResize = shouldResize?.(event, nextValues);

        if (callResize === false) {
          prevValues = lastValid.prevValues;
          startValues.x = lastValid.startX;
          startValues.y = lastValid.startY;
          childNodes.forEach((child, i) => {
            child.position = lastValid.childNodes[i].position;
          });
          return;
        }

        onResize?.(event, nextValues);
        onChange(change, childChanges);
      })
      .on('end', (event: ResizeDragEvent) => {
        onResizeEnd?.(event, { ...prevValues });
        onEnd?.({ ...prevValues });
      });
    selection.call(dragHandler);
  }
  function destroy() {
    selection.on('.drag', null);
  }

  return {
    update,
    destroy,
  };
}
