import {
  boxToRect,
  clampPosition,
  getBoundsOfBoxes,
  getRectsOverlappingArea,
  getViewportForBounds,
  isCoordinateExtent,
  getNodeDimensions,
  nodeToBox,
} from './general';
import { defaultFitViewPadding } from './constants';
import {
  type Transform,
  type XYPosition,
  type Rect,
  type NodeOrigin,
  type NodeBase,
  type EdgeBase,
  type FitViewParamsBase,
  type FitViewOptionsBase,
  type CoordinateExtent,
  type OnError,
  type OnBeforeDeleteBase,
  type NodeLookup,
  type InternalNodeBase,
  type NodeDragItem,
} from '../types';
import { errorMessages } from './constants';

/**
 * Test whether an object is usable as an Edge
 * @public
 * @remarks In TypeScript this is a type guard that will narrow the type of whatever you pass in to Edge if it returns true
 * @param element - The element to test
 * @returns A boolean indicating whether the element is an Edge
 */
export const isEdgeBase = <EdgeType extends EdgeBase = EdgeBase>(element: unknown): element is EdgeType =>
  !!element && typeof element === 'object' && 'id' in element && 'source' in element && 'target' in element;

/**
 * Test whether an object is usable as a Node
 * @public
 * @remarks In TypeScript this is a type guard that will narrow the type of whatever you pass in to Node if it returns true
 * @param element - The element to test
 * @returns A boolean indicating whether the element is an Node
 */
export const isNodeBase = <NodeType extends NodeBase = NodeBase>(element: unknown): element is NodeType =>
  !!element &&
  typeof element === 'object' &&
  'id' in element &&
  'position' in element &&
  !('source' in element) &&
  !('target' in element);

export const isInternalNodeBase = <NodeType extends InternalNodeBase = InternalNodeBase>(
  element: unknown
): element is NodeType =>
  !!element &&
  typeof element === 'object' &&
  'id' in element &&
  'internals' in element &&
  !('source' in element) &&
  !('target' in element);

/**
 * This util is used to tell you what nodes, if any, are connected to the given node
 * as the _target_ of an edge.
 * @public
 * @param node - The node to get the connected nodes from.
 * @param nodes - The array of all nodes.
 * @param edges - The array of all edges.
 * @returns An array of nodes that are connected over edges where the source is the given node.
 *
 * @example
 * ```ts
 *import { getOutgoers } from '@xyflow/react';
 *
 *const nodes = [];
 *const edges = [];
 *
 *const outgoers = getOutgoers(
 *  { id: '1', position: { x: 0, y: 0 }, data: { label: 'node' } },
 *  nodes,
 *  edges,
 *);
 *```
 */
export const getOutgoers = <NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase>(
  node: NodeType | { id: string },
  nodes: NodeType[],
  edges: EdgeType[]
): NodeType[] => {
  if (!node.id) {
    return [];
  }

  const outgoerIds = new Set();
  edges.forEach((edge) => {
    if (edge.source === node.id) {
      outgoerIds.add(edge.target);
    }
  });

  return nodes.filter((n) => outgoerIds.has(n.id));
};

/**
 * This util is used to tell you what nodes, if any, are connected to the given node
 * as the _source_ of an edge.
 * @public
 * @param node - The node to get the connected nodes from.
 * @param nodes - The array of all nodes.
 * @param edges - The array of all edges.
 * @returns An array of nodes that are connected over edges where the target is the given node.
 *
 * @example
 * ```ts
 *import { getIncomers } from '@xyflow/react';
 *
 *const nodes = [];
 *const edges = [];
 *
 *const incomers = getIncomers(
 *  { id: '1', position: { x: 0, y: 0 }, data: { label: 'node' } },
 *  nodes,
 *  edges,
 *);
 *```
 */
export const getIncomers = <NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase>(
  node: NodeType | { id: string },
  nodes: NodeType[],
  edges: EdgeType[]
): NodeType[] => {
  if (!node.id) {
    return [];
  }
  const incomersIds = new Set();
  edges.forEach((edge) => {
    if (edge.target === node.id) {
      incomersIds.add(edge.source);
    }
  });

  return nodes.filter((n) => incomersIds.has(n.id));
};

export const getNodePositionWithOrigin = (node: NodeBase, nodeOrigin: NodeOrigin = [0, 0]): XYPosition => {
  const { width, height } = getNodeDimensions(node);
  const origin = node.origin ?? nodeOrigin;
  const offsetX = width * origin[0];
  const offsetY = height * origin[1];

  return {
    x: node.position.x - offsetX,
    y: node.position.y - offsetY,
  };
};

export type GetNodesBoundsParams<NodeType extends NodeBase = NodeBase> = {
  /**
   * Origin of the nodes: `[0, 0]` for top-left, `[0.5, 0.5]` for center.
   * @default [0, 0]
   */
  nodeOrigin?: NodeOrigin;
  nodeLookup?: NodeLookup<InternalNodeBase<NodeType>>;
};

/**
 * Returns the bounding box that contains all the given nodes in an array. This can
 * be useful when combined with [`getViewportForBounds`](/api-reference/utils/get-viewport-for-bounds)
 * to calculate the correct transform to fit the given nodes in a viewport.
 * @public
 * @remarks Useful when combined with {@link getViewportForBounds} to calculate the correct transform to fit the given nodes in a viewport.
 * @param nodes - Nodes to calculate the bounds for.
 * @returns Bounding box enclosing all nodes.
 *
 * @remarks This function was previously called `getRectOfNodes`
 *
 * @example
 * ```js
 *import { getNodesBounds } from '@xyflow/react';
 *
 *const nodes = [
 *  {
 *    id: 'a',
 *    position: { x: 0, y: 0 },
 *    data: { label: 'a' },
 *    width: 50,
 *    height: 25,
 *  },
 *  {
 *    id: 'b',
 *    position: { x: 100, y: 100 },
 *    data: { label: 'b' },
 *    width: 50,
 *    height: 25,
 *  },
 *];
 *
 *const bounds = getNodesBounds(nodes);
 *```
 */
export const getNodesBounds = <NodeType extends NodeBase = NodeBase>(
  nodes: (NodeType | InternalNodeBase<NodeType> | string)[],
  params: GetNodesBoundsParams<NodeType> = { nodeOrigin: [0, 0] }
): Rect => {
  if (process.env.NODE_ENV === 'development' && !params.nodeLookup) {
    console.warn(
      'Please use `getNodesBounds` from `useReactFlow`/`useSvelteFlow` hook to ensure correct values for sub flows. If not possible, you have to provide a nodeLookup to support sub flows.'
    );
  }

  if (nodes.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  let hasNode = false;
  const box = nodes.reduce(
    (currBox, nodeOrId) => {
      const isId = typeof nodeOrId === 'string';
      let currentNode = !params.nodeLookup && !isId ? nodeOrId : undefined;

      if (params.nodeLookup) {
        currentNode = isId
          ? params.nodeLookup.get(nodeOrId)
          : !isInternalNodeBase(nodeOrId)
            ? params.nodeLookup.get(nodeOrId.id)
            : nodeOrId;
      }

      /*
       * Skip ids/nodes that can't be resolved (e.g. a stale or already-removed id).
       * Merging a phantom box at the origin would stretch the bounds to include
       * (0, 0). This mirrors getInternalNodesBounds, which skips unmatched nodes.
       */
      if (!currentNode) {
        return currBox;
      }

      hasNode = true;
      return getBoundsOfBoxes(currBox, nodeToBox(currentNode, params.nodeOrigin));
    },
    { x: Infinity, y: Infinity, x2: -Infinity, y2: -Infinity }
  );

  return hasNode ? boxToRect(box) : { x: 0, y: 0, width: 0, height: 0 };
};

export type GetInternalNodesBoundsParams<NodeType> = {
  useRelativePosition?: boolean;
  filter?: (node: NodeType) => boolean;
};

/**
 * Determines a bounding box that contains all given nodes in an array
 * @internal
 */
export const getInternalNodesBounds = <NodeType extends InternalNodeBase | NodeDragItem>(
  nodeLookup: Map<string, NodeType>,
  params: GetInternalNodesBoundsParams<NodeType> = {}
): Rect => {
  let box = { x: Infinity, y: Infinity, x2: -Infinity, y2: -Infinity };
  let hasVisibleNodes = false;

  nodeLookup.forEach((node) => {
    if (params.filter === undefined || params.filter(node)) {
      box = getBoundsOfBoxes(box, nodeToBox(node as InternalNodeBase));
      hasVisibleNodes = true;
    }
  });

  return hasVisibleNodes ? boxToRect(box) : { x: 0, y: 0, width: 0, height: 0 };
};

export const getNodesInside = <NodeType extends NodeBase = NodeBase>(
  nodes: Map<string, InternalNodeBase<NodeType>>,
  rect: Rect,
  [tx, ty, tScale]: Transform = [0, 0, 1],
  partially = false,
  // set excludeNonSelectableNodes if you want to pay attention to the nodes "selectable" attribute
  excludeNonSelectableNodes = false
): InternalNodeBase<NodeType>[] => {
  // viewport in flow coordinates, as scalars to avoid a Rect allocation per node
  const paneX = (rect.x - tx) / tScale;
  const paneY = (rect.y - ty) / tScale;
  const paneWidth = rect.width / tScale;
  const paneHeight = rect.height / tScale;

  const visibleNodes: InternalNodeBase<NodeType>[] = [];

  for (const node of nodes.values()) {
    const { measured, selectable = true, hidden = false } = node;

    if ((excludeNonSelectableNodes && !selectable) || hidden) {
      continue;
    }

    const width = measured.width ?? node.width ?? node.initialWidth ?? 0;
    const height = measured.height ?? node.height ?? node.initialHeight ?? 0;
    const { x, y } = node.internals.positionAbsolute;

    const overlappingArea = getRectsOverlappingArea(paneX, paneY, paneWidth, paneHeight, x, y, width, height);
    const area = width * height;

    const partiallyVisible = partially && overlappingArea > 0;
    const forceInitialRender = !node.internals.handleBounds;
    const isVisible = forceInitialRender || partiallyVisible || overlappingArea >= area;

    if (isVisible || node.dragging) {
      visibleNodes.push(node);
    }
  }

  return visibleNodes;
};

/**
 * This utility filters an array of edges, keeping only those where either the source or target
 * node is present in the given array of nodes.
 * @public
 * @param nodes - Nodes you want to get the connected edges for.
 * @param edges - All edges.
 * @returns Array of edges that connect any of the given nodes with each other.
 *
 * @example
 * ```js
 *import { getConnectedEdges } from '@xyflow/react';
 *
 *const nodes = [
 *  { id: 'a', position: { x: 0, y: 0 } },
 *  { id: 'b', position: { x: 100, y: 0 } },
 *];
 *
 *const edges = [
 *  { id: 'a->c', source: 'a', target: 'c' },
 *  { id: 'c->d', source: 'c', target: 'd' },
 *];
 *
 *const connectedEdges = getConnectedEdges(nodes, edges);
 * // => [{ id: 'a->c', source: 'a', target: 'c' }]
 *```
 */
export const getConnectedEdges = <NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase>(
  nodes: NodeType[],
  edges: EdgeType[]
): EdgeType[] => {
  const nodeIds = new Set();
  nodes.forEach((node) => {
    nodeIds.add(node.id);
  });

  return edges.filter((edge) => nodeIds.has(edge.source) || nodeIds.has(edge.target));
};

function getFitViewNodes<
  Params extends NodeLookup<InternalNodeBase<NodeBase>>,
  Options extends FitViewOptionsBase<NodeBase>,
>(nodeLookup: Params, options?: Options) {
  const fitViewNodes: NodeLookup = new Map();
  const optionNodeIds = options?.nodes ? new Set(options.nodes.map((node) => node.id)) : null;

  nodeLookup.forEach((n) => {
    let isVisible: boolean;

    if (options?.includeHiddenNodes) {
      /*
       * when hidden nodes are included they were never rendered, so they have no
       * measured size. Fall back to the declared dimensions (same fallback as
       * nodeToBox) so a hidden node with an intrinsic size still contributes to
       * the fit bounds instead of being dropped by a measured-only check. (#5841)
       */
      const { width, height } = getNodeDimensions(n);
      isVisible = width > 0 && height > 0;
    } else {
      isVisible = Boolean(n.measured.width && n.measured.height && !n.hidden);
    }

    if (isVisible && (!optionNodeIds || optionNodeIds.has(n.id))) {
      fitViewNodes.set(n.id, n);
    }
  });

  return fitViewNodes;
}

export async function fitViewport<
  Params extends FitViewParamsBase<NodeBase>,
  Options extends FitViewOptionsBase<NodeBase>,
>(
  { nodes, width, height, panZoom, minZoom, maxZoom }: Params,
  options?: Omit<Options, 'nodes' | 'includeHiddenNodes'>
): Promise<boolean> {
  if (nodes.size === 0) {
    return true;
  }

  const nodesToFit = getFitViewNodes(nodes, options);

  if (nodesToFit.size === 0) {
    return true;
  }

  const bounds = getInternalNodesBounds(nodesToFit);

  const viewport = getViewportForBounds(
    bounds,
    width,
    height,
    options?.minZoom ?? minZoom,
    options?.maxZoom ?? maxZoom,
    options?.padding ?? defaultFitViewPadding
  );

  return panZoom.setViewport(viewport, {
    duration: options?.duration,
    ease: options?.ease,
    interpolate: options?.interpolate,
  });
}

/**
 * This function calculates the next position of a node, taking into account the node's extent, parent node, and origin.
 *
 * @internal
 * @returns position, positionAbsolute
 */
export function calculateNodePosition<NodeType extends NodeBase>({
  nodeId,
  nextPosition,
  nodeLookup,
  nodeOrigin = [0, 0],
  nodeExtent,
  onError,
}: {
  nodeId: string;
  nextPosition: XYPosition;
  nodeLookup: NodeLookup<InternalNodeBase<NodeType>>;
  nodeOrigin?: NodeOrigin;
  nodeExtent?: CoordinateExtent;
  onError?: OnError;
}): { position: XYPosition; positionAbsolute: XYPosition } {
  const node = nodeLookup.get(nodeId)!;
  const parentNode = node.parentId ? nodeLookup.get(node.parentId) : undefined;
  const { x: parentX, y: parentY } = parentNode ? parentNode.internals.positionAbsolute : { x: 0, y: 0 };

  const origin = node.origin ?? nodeOrigin;
  const extent = getNodeExtent(node, nodeLookup, nodeExtent, onError);

  const positionAbsolute = isCoordinateExtent(extent)
    ? clampPosition(nextPosition, extent, node.measured)
    : nextPosition;

  if (node.measured.width === undefined || node.measured.height === undefined) {
    onError?.('015', errorMessages['error015']());
  }

  return {
    position: {
      x: positionAbsolute.x - parentX + (node.measured.width ?? 0) * origin[0],
      y: positionAbsolute.y - parentY + (node.measured.height ?? 0) * origin[1],
    },
    positionAbsolute,
  };
}

/**
 * Checks if any ancestor of a node is moved. The node then moves along with it and must not be moved on its own.
 *
 * @internal
 */
export function hasMovingAncestor<NodeType extends InternalNodeBase>(
  node: NodeType,
  nodeLookup: Map<string, NodeType>,
  isMoving: (node: NodeType) => boolean | undefined
): boolean {
  const parentNode = node.parentId ? nodeLookup.get(node.parentId) : undefined;

  return !!parentNode && (!!isMoving(parentNode) || hasMovingAncestor(parentNode, nodeLookup, isMoving));
}

/**
 * Returns the absolute position of a node after a move. A node that moves along with an ancestor is not in `movedNodes`
 * and its `positionAbsolute` can still be the old one, so it is derived from the closest ancestor that was moved.
 *
 * @internal
 */
export function getPositionAfterMove(
  node: InternalNodeBase,
  nodeLookup: Map<string, InternalNodeBase>,
  movedNodes: Map<string, InternalNodeBase | NodeDragItem>,
  nodeOrigin?: NodeOrigin
): XYPosition {
  const movedNode = movedNodes.get(node.id);
  const parentNode = node.parentId ? nodeLookup.get(node.parentId) : undefined;

  if (movedNode || !parentNode) {
    return (movedNode ?? node).internals.positionAbsolute;
  }

  const parentPosition = getPositionAfterMove(parentNode, nodeLookup, movedNodes, nodeOrigin);
  const { x, y } = getNodePositionWithOrigin(node, nodeOrigin);

  return { x: parentPosition.x + x, y: parentPosition.y + y };
}

/**
 * Pass in nodes & edges to delete, get arrays of nodes and edges that actually can be deleted
 * @internal
 * @param param.nodesToRemove - The nodes to remove
 * @param param.edgesToRemove - The edges to remove
 * @param param.nodes - All nodes
 * @param param.edges - All edges
 * @param param.onBeforeDelete - Callback to check which nodes and edges can be deleted
 * @returns nodes: nodes that can be deleted, edges: edges that can be deleted
 */
export async function getElementsToRemove<NodeType extends NodeBase = NodeBase, EdgeType extends EdgeBase = EdgeBase>({
  nodesToRemove = [],
  edgesToRemove = [],
  nodes,
  edges,
  onBeforeDelete,
}: {
  nodesToRemove: Partial<NodeType>[];
  edgesToRemove: Partial<EdgeType>[];
  nodes: NodeType[];
  edges: EdgeType[];
  onBeforeDelete?: OnBeforeDeleteBase<NodeType, EdgeType>;
}): Promise<{
  nodes: NodeType[];
  edges: EdgeType[];
}> {
  const nodeIds = new Set(nodesToRemove.map((node) => node.id));
  const matchingNodeMap = new Map<string, NodeType>();
  const children = new Map<string, NodeType[]>();

  for (const node of nodes) {
    if (node.deletable === false) {
      continue;
    }

    if (nodeIds.has(node.id)) {
      matchingNodeMap.set(node.id, node);
    }

    if (node.parentId) {
      const siblings = children.get(node.parentId) ?? [];
      siblings.push(node);
      children.set(node.parentId, siblings);
    }
  }

  const queue = [...matchingNodeMap.keys()];
  for (let index = 0; index < queue.length; index++) {
    for (const child of children.get(queue[index]) ?? []) {
      if (!matchingNodeMap.has(child.id)) {
        matchingNodeMap.set(child.id, child);
        queue.push(child.id);
      }
    }
  }

  const edgeIds = new Set(edgesToRemove.map((edge) => edge.id));
  const matchingEdgeMap = new Map<string, EdgeType>();

  for (const edge of edges) {
    if (edge.deletable !== false && (matchingNodeMap.has(edge.source) || matchingNodeMap.has(edge.target))) {
      matchingEdgeMap.set(edge.id, edge);
    }
  }

  for (const edge of edges) {
    if (edge.deletable !== false && edgeIds.has(edge.id) && !matchingEdgeMap.has(edge.id)) {
      matchingEdgeMap.set(edge.id, edge);
    }
  }

  const matchingNodes = nodes.filter((node) => matchingNodeMap.has(node.id));
  const matchingEdges = Array.from(matchingEdgeMap.values());

  if (!onBeforeDelete) {
    return {
      edges: matchingEdges,
      nodes: matchingNodes,
    };
  }

  const onBeforeDeleteResult = await onBeforeDelete({
    nodes: matchingNodes,
    edges: matchingEdges,
  });

  if (typeof onBeforeDeleteResult === 'boolean') {
    return onBeforeDeleteResult ? { edges: matchingEdges, nodes: matchingNodes } : { edges: [], nodes: [] };
  }

  return onBeforeDeleteResult;
}

// @internal
export function getNodeExtent(
  node: Pick<InternalNodeBase, 'extent' | 'parentId' | 'expandParent'>,
  nodeLookup: NodeLookup,
  nodeExtent?: CoordinateExtent,
  onError?: OnError
): CoordinateExtent | undefined {
  const parentNode = node.parentId ? nodeLookup.get(node.parentId) : undefined;
  const { x: parentX, y: parentY } = parentNode?.internals.positionAbsolute ?? { x: 0, y: 0 };

  if (node.extent === 'parent') {
    if (node.expandParent) return undefined;

    if (!parentNode) {
      onError?.('005', errorMessages['error005']());
      return undefined;
    }
    const { width, height } = getNodeDimensions(parentNode);
    return width && height
      ? [
          [parentX, parentY],
          [parentX + width, parentY + height],
        ]
      : undefined;
  }

  if (parentNode && isCoordinateExtent(node.extent)) {
    return [
      [node.extent[0][0] + parentX, node.extent[0][1] + parentY],
      [node.extent[1][0] + parentX, node.extent[1][1] + parentY],
    ];
  }

  return isCoordinateExtent(node.extent) ? node.extent : nodeExtent;
}
