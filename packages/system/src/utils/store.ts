import { dimensionChange, DimensionChange, infiniteExtent, positionChange, PositionChange, type ZIndexMode } from '..';
import {
  type NodeBase,
  type CoordinateExtent,
  type HandleBounds,
  type InternalNodeUpdate,
  type NodeHandleBounds,
  type NodeOrigin,
  type PanZoomInstance,
  type Transform,
  type XYPosition,
  type ConnectionLookup,
  type EdgeBase,
  type EdgeLookup,
  type InternalNodeBase,
  type NodeLookup,
  type Rect,
  type ParentLookup,
  type NodeConnection,
} from '../types';
import { getDimensions, getHandleBounds } from './dom';
import {
  clampPosition,
  clampPositionToParent,
  getBoundsOfRects,
  getNodeDimensions,
  isCoordinateExtent,
  isNumeric,
  nodeToRect,
} from './general';
import { getNodePositionWithOrigin } from './graph';
import { type ParentExpandChild } from './types';

const SELECTED_NODE_Z = 1000;
const ROOT_PARENT_Z_INCREMENT = 10;

const defaultOptions = {
  nodeOrigin: [0, 0] as NodeOrigin,
  nodeExtent: infiniteExtent,
  elevateNodesOnSelect: true,
  zIndexMode: 'basic' as ZIndexMode,
  defaults: {},
};

const adoptUserNodesDefaultOptions = {
  ...defaultOptions,
  checkEquality: true,
};

function mergeObjects<T extends Record<string, unknown>>(base: T, incoming?: Partial<T>): T {
  const result = { ...base };
  for (const key in incoming) {
    if (incoming[key] !== undefined) {
      // typecast is safe here, because we check for undefined
      result[key] = (incoming as T)[key]!;
    }
  }

  return result;
}

function getPositionAbsolute(
  node: NodeBase,
  nodeOrigin?: NodeOrigin,
  nodeExtent: CoordinateExtent = infiniteExtent
): XYPosition {
  const positionWithOrigin = getNodePositionWithOrigin(node, nodeOrigin);
  const extent = isCoordinateExtent(node.extent) ? node.extent : nodeExtent;
  return clampPosition(positionWithOrigin, extent, getNodeDimensions(node));
}

export function updateAbsolutePositions<NodeType extends NodeBase>(
  nodeLookup: NodeLookup<InternalNodeBase<NodeType>>,
  parentLookup: ParentLookup<InternalNodeBase<NodeType>>,
  options?: UpdateNodesOptions<NodeType>
) {
  const _options = mergeObjects(defaultOptions, options);
  for (const node of nodeLookup.values()) {
    if (node.parentId) {
      updateChildNode(node, nodeLookup, parentLookup, _options);
    } else {
      node.internals.positionAbsolute = getPositionAbsolute(node, _options.nodeOrigin, _options.nodeExtent);
    }
  }
}

function parseHandles(userNode: NodeBase, internalNode?: InternalNodeBase): NodeHandleBounds | undefined {
  if (!userNode.handles) {
    return !userNode.measured ? undefined : internalNode?.internals.handleBounds;
  }

  const source: HandleBounds[] = [];
  const target: HandleBounds[] = [];

  for (const handle of userNode.handles) {
    const handleBounds = {
      id: handle.id,
      width: handle.width ?? 1,
      height: handle.height ?? 1,
      nodeId: userNode.id,
      x: handle.x,
      y: handle.y,
      position: handle.position,
      type: handle.type,
    };
    if (handle.type === 'source') {
      source.push(handleBounds);
    } else if (handle.type === 'target') {
      target.push(handleBounds);
    }
  }

  return {
    source,
    target,
  };
}

type UpdateNodesOptions<NodeType extends NodeBase> = {
  nodeOrigin?: NodeOrigin;
  nodeExtent?: CoordinateExtent;
  elevateNodesOnSelect?: boolean;
  defaults?: Partial<NodeType>;
  zIndexMode?: ZIndexMode;
  checkEquality?: boolean;
};

export function isManualZIndexMode(zIndexMode?: ZIndexMode): boolean {
  return zIndexMode === 'manual';
}

type AdoptUserNodesReturn = {
  nodesInitialized: boolean;
  hasSelectedNodes: boolean;
  updatedNodes: Set<string>;
};

type SubflowContext<NodeType extends NodeBase> = {
  nodeLookup: NodeLookup<InternalNodeBase<NodeType>>;
  parentLookup: ParentLookup<InternalNodeBase<NodeType>>;
  options: UpdateNodesOptions<NodeType>;
  rootParentIndex: { i: number };
  processedNodes: Set<string>;
  deferredChildNodes: Map<string, InternalNodeBase<NodeType>[]>;
  updateNode: (node: InternalNodeBase<NodeType>) => void;
};

export function adoptUserNodes<NodeType extends NodeBase>(
  nodes: NodeType[],
  nodeLookup: NodeLookup<InternalNodeBase<NodeType>>,
  parentLookup: ParentLookup<InternalNodeBase<NodeType>>,
  options: UpdateNodesOptions<NodeType> = {}
): AdoptUserNodesReturn {
  const _options = mergeObjects(adoptUserNodesDefaultOptions, options);
  const rootParentIndex = { i: 0 };
  const tmpLookup = new Map(nodeLookup);
  const hasSubflows = !!options.defaults?.parentId || nodes.some((node) => !!node.parentId);
  const selectedNodeZ: number =
    _options?.elevateNodesOnSelect && !isManualZIndexMode(_options.zIndexMode) ? SELECTED_NODE_Z : 0;
  // We track the nodes that already have been processed (relevant for subflows)
  const processedNodes = new Set<string>();
  // Deferred child nodes are grouped by the parent id they are waiting for
  const deferredChildNodes = new Map<string, InternalNodeBase<NodeType>[]>();
  let nodesInitialized = nodes.length > 0;
  let hasSelectedNodes = false;
  const updatedNodes = new Set<string>();
  function updateNode(node: InternalNodeBase<NodeType>) {
    if (updatedNodes.has(node.id)) {
      const internalNode = nodeLookup.get(node.id);
      if (internalNode) {
        Object.assign(internalNode, node);
      }
    } else {
      updatedNodes.add(node.id);
      nodeLookup.set(node.id, node);
    }
  }

  nodeLookup.clear();
  parentLookup.clear();

  const subflowContext = {
    nodeLookup,
    parentLookup,
    options,
    rootParentIndex,
    processedNodes,
    deferredChildNodes,
    updateNode,
  };

  for (const userNode of nodes) {
    let internalNode = tmpLookup.get(userNode.id);

    if (_options.checkEquality && userNode === internalNode?.internals.userNode) {
      nodeLookup.set(userNode.id, internalNode);
    } else {
      internalNode = {
        ..._options.defaults,
        ...userNode,
        measured: {
          width: userNode.measured?.width,
          height: userNode.measured?.height,
        },
        internals: {
          positionAbsolute: getPositionAbsolute(userNode, _options.nodeOrigin, _options.nodeExtent),
          // if user re-initializes the node or removes `measured` for whatever reason, we reset the handleBounds so that the node gets re-measured
          handleBounds: parseHandles(userNode, internalNode),
          z: calculateZ(userNode, selectedNodeZ, _options.zIndexMode),
          userNode,
          isParent: false,
        },
      };

      updateNode(internalNode);
    }

    if (
      (internalNode.measured === undefined ||
        internalNode.measured.width === undefined ||
        internalNode.measured.height === undefined) &&
      !internalNode.hidden
    ) {
      nodesInitialized = false;
    }

    if (hasSubflows) {
      resolveSubflowsForNode(internalNode, subflowContext);
    }

    hasSelectedNodes ||= userNode.selected ?? false;
  }

  if (process.env.NODE_ENV === 'development') {
    // Any deferred child node which has not been processed yet is missing a parent node
    for (const childNodes of deferredChildNodes.values()) {
      childNodes.forEach((childNode) => {
        console.warn(`Parent node with id "${childNode.parentId}" is missing for child node with id "${childNode.id}"`);
      });
    }
  }

  for (const id of tmpLookup.keys()) {
    const node = nodeLookup.get(id);
    if (!node) {
      updatedNodes.add(id);
    } else if (node.internals.isParent && !parentLookup.has(id)) {
      // An unchanged parent can lose its last child without receiving a new user node.
      const internals = { ...node.internals, isParent: false };
      if (internals.rootParentIndex !== undefined) {
        // Keep the group's index so it returns to the same layer if a child is added again.
        internals.z = calculateZ(internals.userNode, selectedNodeZ, _options.zIndexMode);
      }
      updateNode({ ...node, internals });
    }
  }

  return { nodesInitialized, hasSelectedNodes, updatedNodes };
}

function resolveSubflowsForNode<NodeType extends NodeBase>(
  node: InternalNodeBase<NodeType>,
  context: SubflowContext<NodeType>
) {
  const { nodeLookup, parentLookup, options, rootParentIndex, processedNodes, deferredChildNodes, updateNode } =
    context;

  // The parent may appear later in the nodes array or may itself still be deferred.
  if (node.parentId && !processedNodes.has(node.parentId)) {
    const children = deferredChildNodes.get(node.parentId) ?? [];
    children.push(node);
    deferredChildNodes.set(node.parentId, children);
    return;
  }

  if (node.parentId) {
    updateChildNode(node, nodeLookup, parentLookup, options, rootParentIndex, updateNode);
  }

  processedNodes.add(node.id);

  // Processing this node may unblock multiple generations of descendants.
  const children = deferredChildNodes.get(node.id);
  if (children) {
    deferredChildNodes.delete(node.id);
    children.forEach((child) => resolveSubflowsForNode(child, context));
  }
}

function updateParentLookup<NodeType extends NodeBase>(
  node: InternalNodeBase<NodeType>,
  parentLookup: ParentLookup<InternalNodeBase<NodeType>>,
  parentNode: InternalNodeBase<NodeType>,
  updateNode: (node: InternalNodeBase<NodeType>) => void
) {
  if (!node.parentId) {
    return;
  }

  const childNodes = parentLookup.get(node.parentId);

  if (childNodes) {
    childNodes.set(node.id, node);
  } else {
    parentLookup.set(node.parentId, new Map([[node.id, node]]));
  }

  if (!parentNode.internals.isParent) {
    updateNode({
      ...parentNode,
      internals: {
        ...parentNode.internals,
        isParent: true,
      },
    });
  }
}

/**
 * Updates positionAbsolute and zIndex of a child node and the parentLookup.
 */
function updateChildNode<NodeType extends NodeBase>(
  node: InternalNodeBase<NodeType>,
  nodeLookup: NodeLookup<InternalNodeBase<NodeType>>,
  parentLookup: ParentLookup<InternalNodeBase<NodeType>>,
  options: UpdateNodesOptions<NodeType>,
  rootParentIndex?: { i: number },
  updateNode: (node: InternalNodeBase<NodeType>) => void = (node) => {
    nodeLookup.set(node.id, node);
  }
) {
  const mergedOptions = mergeObjects(adoptUserNodesDefaultOptions, options);
  const { zIndexMode } = mergedOptions;
  const parentId = node.parentId!;
  let parentNode = nodeLookup.get(parentId);

  if (!parentNode) {
    console.warn(`Parent node ${parentId} not found.`);
    return;
  }

  // Apply the group offset once, when the first child appears or returns.
  if (
    rootParentIndex &&
    !parentNode.parentId &&
    (!parentNode.internals.isParent || parentNode.internals.rootParentIndex === undefined) &&
    zIndexMode === 'auto'
  ) {
    const index = parentNode.internals.rootParentIndex ?? ++rootParentIndex.i;
    parentNode = {
      ...parentNode,
      internals: {
        ...parentNode.internals,
        isParent: true,
        rootParentIndex: index,
        z: parentNode.internals.z + index * ROOT_PARENT_Z_INCREMENT,
      },
    };
    updateNode(parentNode);
  }

  // But we need to update rootParentIndex.i also when parent has not been updated
  if (rootParentIndex && parentNode.internals.rootParentIndex !== undefined) {
    rootParentIndex.i = parentNode.internals.rootParentIndex;
  }

  const updatedNode = updateChildXYZ(node, parentNode, { nodeLookup, options: mergedOptions, updateNode });
  updateParentLookup(updatedNode, parentLookup, parentNode, updateNode);
}

/**
 * Updates positionAbsolute and zIndex of a child node and the parentLookup.
 */
function updateChildXYZ<NodeType extends NodeBase>(
  node: InternalNodeBase<NodeType>,
  parentNode: InternalNodeBase<NodeType>,
  context: {
    nodeLookup: NodeLookup<InternalNodeBase<NodeType>>;
    options: Required<UpdateNodesOptions<NodeType>>;
    updateNode: (node: InternalNodeBase<NodeType>) => void;
  }
) {
  const { elevateNodesOnSelect, nodeOrigin, nodeExtent, zIndexMode } = context.options;

  const selectedNodeZ = elevateNodesOnSelect && !isManualZIndexMode(zIndexMode) ? SELECTED_NODE_Z : 0;
  const { x, y, z } = calculateChildXYZ(node, parentNode, nodeOrigin, nodeExtent, selectedNodeZ, zIndexMode);
  const { positionAbsolute } = node.internals;
  const positionChanged = x !== positionAbsolute.x || y !== positionAbsolute.y;

  if (positionChanged || z !== node.internals.z) {
    // we create a new object to mark the node as updated
    const newNode = {
      ...node,
      internals: {
        ...node.internals,
        positionAbsolute: positionChanged ? { x, y } : positionAbsolute,
        z,
      },
    };
    context.updateNode(newNode);
    return newNode;
  }
  return node;
}

function calculateZ(node: NodeBase, selectedNodeZ: number, zIndexMode: ZIndexMode): number {
  const zIndex = isNumeric(node.zIndex) ? node.zIndex : 0;

  if (isManualZIndexMode(zIndexMode)) {
    return zIndex;
  }

  return zIndex + (node.selected ? selectedNodeZ : 0);
}

function calculateChildXYZ<NodeType extends NodeBase>(
  childNode: InternalNodeBase<NodeType>,
  parentNode: InternalNodeBase<NodeType>,
  nodeOrigin: NodeOrigin,
  nodeExtent: CoordinateExtent,
  selectedNodeZ: number,
  zIndexMode: ZIndexMode
) {
  const { x: parentX, y: parentY } = parentNode.internals.positionAbsolute;
  const childDimensions = getNodeDimensions(childNode);
  const positionWithOrigin = getNodePositionWithOrigin(childNode, nodeOrigin);
  const clampedPosition = isCoordinateExtent(childNode.extent)
    ? clampPosition(positionWithOrigin, childNode.extent, childDimensions)
    : positionWithOrigin;

  let absolutePosition = clampPosition(
    { x: parentX + clampedPosition.x, y: parentY + clampedPosition.y },
    nodeExtent,
    childDimensions
  );

  if (childNode.extent === 'parent') {
    absolutePosition = clampPositionToParent(absolutePosition, childDimensions, parentNode);
  }

  const childZ = calculateZ(childNode, selectedNodeZ, zIndexMode);
  const parentZ = parentNode.internals.z ?? 0;

  return {
    x: absolutePosition.x,
    y: absolutePosition.y,
    z: parentZ >= childZ ? parentZ + 1 : childZ,
  };
}

export function handleExpandParent(
  children: ParentExpandChild[],
  nodeLookup: NodeLookup,
  parentLookup: ParentLookup,
  nodeOrigin: NodeOrigin = [0, 0]
): (DimensionChange | PositionChange)[] {
  const changes: (DimensionChange | PositionChange)[] = [];
  const parentExpansions = new Map<string, { expandedRect: Rect; parent: InternalNodeBase }>();

  // determine the expanded rectangle the child nodes would take for each parent
  for (const child of children) {
    const parent = nodeLookup.get(child.parentId);
    if (!parent) {
      continue;
    }

    const parentRect = parentExpansions.get(child.parentId)?.expandedRect ?? nodeToRect(parent);
    const expandedRect = getBoundsOfRects(parentRect, child.rect);

    parentExpansions.set(child.parentId, { expandedRect, parent });
  }

  if (parentExpansions.size > 0) {
    parentExpansions.forEach(({ expandedRect, parent }, parentId) => {
      // determine the position & dimensions of the parent
      const positionAbsolute = parent.internals.positionAbsolute;
      const dimensions = getNodeDimensions(parent);
      const origin = parent.origin ?? nodeOrigin;

      // determine how much the parent expands in width and position
      const xChange =
        expandedRect.x < positionAbsolute.x ? Math.round(Math.abs(positionAbsolute.x - expandedRect.x)) : 0;
      const yChange =
        expandedRect.y < positionAbsolute.y ? Math.round(Math.abs(positionAbsolute.y - expandedRect.y)) : 0;

      const newWidth = Math.max(dimensions.width, Math.round(expandedRect.width));
      const newHeight = Math.max(dimensions.height, Math.round(expandedRect.height));

      const widthChange = (newWidth - dimensions.width) * origin[0];
      const heightChange = (newHeight - dimensions.height) * origin[1];

      // We need to correct the position of the parent node if the origin is not [0,0]
      if (xChange > 0 || yChange > 0 || widthChange || heightChange) {
        changes.push(
          positionChange(parentId, {
            x: parent.position.x - xChange + widthChange,
            y: parent.position.y - yChange + heightChange,
          })
        );

        /*
         * We move all child nodes in the opposite direction
         * so the x,y changes of the parent do not move the children
         */
        parentLookup.get(parentId)?.forEach((childNode) => {
          if (!children.some((child) => child.id === childNode.id)) {
            changes.push(
              positionChange(childNode.id, {
                x: childNode.position.x + xChange,
                y: childNode.position.y + yChange,
              })
            );
          }
        });
      }

      // We need to correct the dimensions of the parent node if the origin is not [0,0]
      if (dimensions.width < expandedRect.width || dimensions.height < expandedRect.height || xChange || yChange) {
        changes.push({
          id: parentId,
          type: 'dimensions',
          setAttributes: true,
          dimensions: {
            width: newWidth + (xChange ? origin[0] * xChange - widthChange : 0),
            height: newHeight + (yChange ? origin[1] * yChange - heightChange : 0),
          },
        });
      }
    });
  }

  return changes;
}

export function updateNodeInternals<NodeType extends InternalNodeBase>(
  updates: Map<string, InternalNodeUpdate>,
  nodeLookup: NodeLookup<NodeType>,
  parentLookup: ParentLookup<NodeType>,
  domNode: HTMLElement | null,
  nodeOrigin?: NodeOrigin,
  nodeExtent?: CoordinateExtent,
  zIndexMode?: ZIndexMode
): { changes: (DimensionChange | PositionChange)[]; updatedInternals: boolean; updatedNodes: Set<string> } {
  const updatedNodes = new Set<string>();
  const updateNode = (node: NodeType) => {
    nodeLookup.set(node.id, node);
    updatedNodes.add(node.id);
  };
  const viewportNode = domNode?.querySelector('.xyflow__viewport');
  let updatedInternals = false;

  if (!viewportNode) {
    return { changes: [], updatedInternals, updatedNodes };
  }

  const changes: (DimensionChange | PositionChange)[] = [];
  const style = window.getComputedStyle(viewportNode);
  const { m22: zoom } = new window.DOMMatrixReadOnly(style.transform);
  // in this array we collect nodes, that might trigger changes (like expanding parent)
  const parentExpandChildren: ParentExpandChild[] = [];
  const expandParentIds: string[] = [];

  for (const update of updates.values()) {
    const node = nodeLookup.get(update.id);
    if (!node) {
      continue;
    }

    if (node.hidden) {
      updateNode({
        ...node,
        internals: {
          ...node.internals,
          handleBounds: undefined,
        },
      });
      updatedInternals = true;
      continue;
    }

    const dimensions = getDimensions(update.nodeElement);
    const dimensionChanged = node.measured.width !== dimensions.width || node.measured.height !== dimensions.height;
    const doUpdate = !!(
      dimensions.width &&
      dimensions.height &&
      (dimensionChanged || !node.internals.handleBounds || update.force)
    );

    if (doUpdate) {
      const nodeBounds = update.nodeElement.getBoundingClientRect();
      const measuredNode = { ...node, measured: dimensions };

      const newNode = {
        ...measuredNode,
        internals: {
          ...node.internals,
          positionAbsolute: node.parentId
            ? node.internals.positionAbsolute
            : getPositionAbsolute(measuredNode, nodeOrigin, nodeExtent),
          handleBounds: {
            source: getHandleBounds('source', update.nodeElement, nodeBounds, zoom, node.id),
            target: getHandleBounds('target', update.nodeElement, nodeBounds, zoom, node.id),
          },
        },
      };

      updateNode(newNode);
      updatedInternals = true;

      if (dimensionChanged) {
        changes.push(dimensionChange(node.id, dimensions));

        if (node.expandParent && node.parentId) {
          expandParentIds.push(node.id);
        }
      }
    }
  }

  if (updatedInternals) {
    const childOptions = { nodeOrigin, nodeExtent, zIndexMode };
    for (const childNodes of parentLookup.values()) {
      for (const childId of childNodes.keys()) {
        const childNode = nodeLookup.get(childId);
        if (childNode) {
          updateChildNode(childNode, nodeLookup, parentLookup, childOptions, undefined, (node) =>
            updateNode(node as NodeType)
          );
        }
      }
    }
  }

  for (const id of expandParentIds) {
    const node = nodeLookup.get(id)!;
    parentExpandChildren.push({ id, parentId: node.parentId!, rect: nodeToRect(node, nodeOrigin) });
  }

  if (parentExpandChildren.length > 0) {
    const parentExpandChanges = handleExpandParent(parentExpandChildren, nodeLookup, parentLookup, nodeOrigin);
    changes.push(...parentExpandChanges);
  }

  return { changes, updatedInternals, updatedNodes };
}

export async function panBy({
  delta,
  panZoom,
  transform,
  translateExtent,
  width,
  height,
}: {
  delta: XYPosition;
  panZoom: PanZoomInstance | null;
  transform: Transform;
  translateExtent: CoordinateExtent;
  width: number;
  height: number;
}): Promise<boolean> {
  if (!panZoom || (!delta.x && !delta.y)) {
    return false;
  }

  const nextViewport = await panZoom.setViewportConstrained(
    {
      x: transform[0] + delta.x,
      y: transform[1] + delta.y,
      zoom: transform[2],
    },
    [
      [0, 0],
      [width, height],
    ],
    translateExtent
  );

  const transformChanged =
    !!nextViewport &&
    (nextViewport.x !== transform[0] || nextViewport.y !== transform[1] || nextViewport.k !== transform[2]);

  return transformChanged;
}

/**
 * this function adds the connection to the connectionLookup
 * at the following keys: nodeId-type-handleId, nodeId-type and nodeId
 * @param type type of the connection
 * @param connection connection that should be added to the lookup
 * @param connectionKey at which key the connection should be added
 * @param connectionLookup reference to the connection lookup
 * @param nodeId nodeId of the connection
 * @param handleId handleId of the connection
 */
function addConnectionToLookup(
  type: 'source' | 'target',
  connection: NodeConnection,
  connectionKey: string,
  connectionLookup: ConnectionLookup,
  nodeId: string,
  handleId: string | null,
  updatedConnectionKeys: Set<string>
) {
  /*
   * We add the connection to the connectionLookup at the following keys
   * 1. nodeId, 2. nodeId-type, 3. nodeId-type-handleId
   * If the key already exists, we add the connection to the existing map
   */
  let key = nodeId;
  let nodeMap = connectionLookup.get(key);
  if (!nodeMap || !updatedConnectionKeys.has(key)) {
    nodeMap = new Map(nodeMap);
    updatedConnectionKeys.add(key);
    connectionLookup.set(key, nodeMap);
  }
  nodeMap.set(connectionKey, connection);

  key = `${nodeId}-${type}`;
  let typeMap = connectionLookup.get(key);
  if (!typeMap || !updatedConnectionKeys.has(key)) {
    typeMap = new Map(typeMap);
    updatedConnectionKeys.add(key);
    connectionLookup.set(key, typeMap);
  }
  typeMap.set(connectionKey, connection);

  if (handleId) {
    key = `${nodeId}-${type}-${handleId}`;
    let handleMap = connectionLookup.get(key);
    if (!handleMap || !updatedConnectionKeys.has(key)) {
      handleMap = new Map(handleMap);
      updatedConnectionKeys.add(key);
      connectionLookup.set(key, handleMap);
    }
    handleMap.set(connectionKey, connection);
  }
}

function removeConnectionFromLookup(
  type: 'source' | 'target',
  connectionKey: string,
  connectionLookup: ConnectionLookup,
  nodeId: string,
  handleId: string | null,
  updatedConnectionKeys: Set<string>
) {
  const keys = [nodeId, `${nodeId}-${type}`];

  if (handleId) {
    keys.push(`${nodeId}-${type}-${handleId}`);
  }

  for (const key of keys) {
    let map = connectionLookup.get(key);

    if (!map) {
      continue;
    }

    if (!updatedConnectionKeys.has(key)) {
      map = new Map(map);
      connectionLookup.set(key, map);
      updatedConnectionKeys.add(key);
    }

    map.delete(connectionKey);

    if (map.size === 0) {
      connectionLookup.delete(key);
    }
  }
}

function syncEdgeConnections(
  connectionLookup: ConnectionLookup,
  edge: EdgeBase,
  action: 'add' | 'remove',
  updatedConnectionKeys: Set<string>
) {
  const { source: sourceNode, target: targetNode, sourceHandle = null, targetHandle = null } = edge;
  const connection = { edgeId: edge.id, source: sourceNode, target: targetNode, sourceHandle, targetHandle };
  const sourceKey = `${sourceNode}-${sourceHandle}--${targetNode}-${targetHandle}`;
  const targetKey = `${targetNode}-${targetHandle}--${sourceNode}-${sourceHandle}`;

  if (action === 'add') {
    addConnectionToLookup(
      'source',
      connection,
      targetKey,
      connectionLookup,
      sourceNode,
      sourceHandle,
      updatedConnectionKeys
    );
    addConnectionToLookup(
      'target',
      connection,
      sourceKey,
      connectionLookup,
      targetNode,
      targetHandle,
      updatedConnectionKeys
    );
  } else {
    removeConnectionFromLookup('source', targetKey, connectionLookup, sourceNode, sourceHandle, updatedConnectionKeys);
    removeConnectionFromLookup('target', sourceKey, connectionLookup, targetNode, targetHandle, updatedConnectionKeys);
  }
}

export function updateConnectionLookup(
  connectionLookup: ConnectionLookup,
  edgeLookup: EdgeLookup,
  edges: EdgeBase[]
): { updatedEdges: Set<string> } {
  const tmpLookup = new Map(edgeLookup);
  const updatedEdges = new Set<string>();
  // Clone each affected connection map once, preserving subscribers' previous snapshots.
  const updatedConnectionKeys = new Set<string>();
  const connectionsToAdd: EdgeBase[] = [];

  edgeLookup.clear();

  for (const edge of edges) {
    const existing = tmpLookup.get(edge.id);

    if (existing === edge) {
      edgeLookup.set(edge.id, edge);
      continue;
    }

    // Data, selection and style changes should not affect the connection lookup
    if (
      !existing ||
      existing.source !== edge.source ||
      existing.target !== edge.target ||
      // we use != because handles can be null or undefined
      existing.sourceHandle != edge.sourceHandle ||
      existing.targetHandle != edge.targetHandle
    ) {
      if (existing) {
        syncEdgeConnections(connectionLookup, existing, 'remove', updatedConnectionKeys);
      }
      connectionsToAdd.push(edge);
    }

    edgeLookup.set(edge.id, edge);
    updatedEdges.add(edge.id);
  }

  for (const edge of tmpLookup.values()) {
    if (!edgeLookup.has(edge.id)) {
      syncEdgeConnections(connectionLookup, edge, 'remove', updatedConnectionKeys);
      updatedEdges.add(edge.id);
    }
  }

  // Remove old connections before adding new ones that may use the same connection key.
  for (const edge of connectionsToAdd) {
    syncEdgeConnections(connectionLookup, edge, 'add', updatedConnectionKeys);
  }

  return { updatedEdges };
}
