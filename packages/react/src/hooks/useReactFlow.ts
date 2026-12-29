import {
  evaluateAbsolutePosition,
  getElementsToRemove,
  getNodesBounds,
  getOverlappingArea,
  isRectFullyOverlapped,
  isRectObject,
  isInternalNodeBase,
  nodeToRect,
  RemoveChange,
  withResolvers,
  changeParentNode,
  type Rect,
  removeChange,
  getConnectionsFromLookup,
} from '@xyflow/system';

import useViewportHelper from './useViewportHelper';
import { useOptionsStore, useReactFlowStoreApi } from './useReactFlowStore';
import { useBatchContext } from '../components/BatchProvider';
import { isEdge, isNode } from '../utils';
import type {
  ReactFlowInstance,
  Node,
  Edge,
  InternalNode,
  ReactFlowState,
  GeneralHelpers,
  FitViewOptions,
} from '../types';

const selector = (s: ReactFlowState) => !!s.panZoom;

/**
 * This hook returns a ReactFlowInstance that can be used to update nodes and edges, manipulate the viewport, or query the current state of the flow.
 *
 * @public
 * @example
 * ```jsx
 *import { useCallback, useState } from 'react';
 *import { useReactFlow } from '@xyflow/react';
 *
 *export function NodeCounter() {
 *  const reactFlow = useReactFlow();
 *  const [count, setCount] = useState(0);
 *  const countNodes = useCallback(() => {
 *    setCount(reactFlow.getNodes().length);
 *    // you need to pass it as a dependency if you are using it with useEffect or useCallback
 *    // because at the first render, it's not initialized yet and some functions might not work.
 *  }, [reactFlow]);
 *
 *  return (
 *    <div>
 *      <button onClick={countNodes}>Update count</button>
 *      <p>There are {count} nodes in the flow.</p>
 *    </div>
 *  );
 *}
 *```
 */
export function useReactFlow<NodeType extends Node = Node, EdgeType extends Edge = Edge>(): ReactFlowInstance<
  NodeType,
  EdgeType
> {
  const viewportHelper = useViewportHelper();
  const { optionsStore, viewportStore, nodesStore, edgesStore } = useReactFlowStoreApi();
  const batchContext = useBatchContext();
  const viewportInitialized = useOptionsStore(selector);

  const getInternalNode: GeneralHelpers<NodeType, EdgeType>['getInternalNode'] = (id) =>
    nodesStore.getState().nodeLookup.get(id) as InternalNode<NodeType>;

  const setNodes: GeneralHelpers<NodeType, EdgeType>['setNodes'] = (payload) => {
    batchContext.nodeQueue.push(payload as NodeType[]);
  };

  const setEdges: GeneralHelpers<NodeType, EdgeType>['setEdges'] = (payload) => {
    batchContext.edgeQueue.push(payload as EdgeType[]);
  };

  const getNodeRect = (node: NodeType | { id: string }): Rect | null => {
    const { nodeLookup } = nodesStore.getState();
    const { nodeOrigin } = optionsStore.getState();

    const nodeToUse = isNode<NodeType>(node) ? node : nodeLookup.get(node.id)!;
    const position = nodeToUse.parentId
      ? evaluateAbsolutePosition(nodeToUse.position, nodeToUse.measured, nodeToUse.parentId, nodeLookup, nodeOrigin)
      : nodeToUse.position;

    const nodeWithPosition = {
      ...nodeToUse,
      position,
      width: nodeToUse.measured?.width ?? nodeToUse.width,
      height: nodeToUse.measured?.height ?? nodeToUse.height,
    };

    return nodeToRect(nodeWithPosition, nodeToUse.parentId ? undefined : nodeOrigin);
  };

  const updateNode: GeneralHelpers<NodeType, EdgeType>['updateNode'] = (
    id,
    nodeUpdate,
    options = { replace: false }
  ) => {
    setNodes((prevNodes) =>
      prevNodes.map((node) => {
        if (node.id === id) {
          const nextNode = typeof nodeUpdate === 'function' ? nodeUpdate(node) : nodeUpdate;
          return options.replace && isNode(nextNode) ? (nextNode as NodeType) : { ...node, ...nextNode };
        }

        return node;
      })
    );
  };

  const updateEdge: GeneralHelpers<NodeType, EdgeType>['updateEdge'] = (
    id,
    edgeUpdate,
    options = { replace: false }
  ) => {
    setEdges((prevEdges) =>
      prevEdges.map((edge) => {
        if (edge.id === id) {
          const nextEdge = typeof edgeUpdate === 'function' ? edgeUpdate(edge) : edgeUpdate;
          return options.replace && isEdge(nextEdge) ? (nextEdge as EdgeType) : { ...edge, ...nextEdge };
        }

        return edge;
      })
    );
  };

  const generalHelper: GeneralHelpers<NodeType, EdgeType> = {
    getNodes: () => nodesStore.getState().nodes.map((n) => ({ ...n })) as NodeType[],
    getNode: (id) => getInternalNode(id)?.internals.userNode,
    getInternalNode,
    getEdges: () => {
      const { edges = [] } = edgesStore.getState();
      return edges.map((e) => ({ ...e })) as EdgeType[];
    },
    getEdge: (id) => edgesStore.getState().edgeLookup.get(id) as EdgeType,
    setNodes,
    setEdges,
    addNodes: (payload) => {
      const newNodes = Array.isArray(payload) ? payload : [payload];
      batchContext.nodeQueue.push((nodes) => [...nodes, ...newNodes]);
    },
    addEdges: (payload) => {
      const newEdges = Array.isArray(payload) ? payload : [payload];
      batchContext.edgeQueue.push((edges) => [...edges, ...newEdges]);
    },
    toObject: () => {
      const { nodes = [] } = nodesStore.getState();
      const { edges = [] } = edgesStore.getState();
      const { transform } = viewportStore.getState();
      const [x, y, zoom] = transform;
      return {
        nodes: nodes.map((n) => ({ ...n })) as NodeType[],
        edges: edges.map((e) => ({ ...e })) as EdgeType[],
        viewport: {
          x,
          y,
          zoom,
        },
      };
    },
    deleteElements: async ({ nodes: nodesToRemove = [], edges: edgesToRemove = [] }) => {
      const { nodes } = nodesStore.getState();
      const { edges } = edgesStore.getState();
      const { onNodesDelete, onEdgesDelete, emitNodeChanges, emitEdgeChanges, onDelete, onBeforeDelete } =
        optionsStore.getState();
      const { nodes: matchingNodes, edges: matchingEdges } = await getElementsToRemove({
        nodesToRemove,
        edgesToRemove,
        nodes,
        edges,
        onBeforeDelete,
      });

      const hasMatchingEdges = matchingEdges.length > 0;
      const hasMatchingNodes = matchingNodes.length > 0;

      if (hasMatchingEdges) {
        const edgeChanges: RemoveChange[] = matchingEdges.map((e) => removeChange(e.id));

        onEdgesDelete?.(matchingEdges);
        emitEdgeChanges(edgeChanges);
      }

      if (hasMatchingNodes) {
        const nodeChanges: RemoveChange[] = matchingNodes.map((n) => removeChange(n.id));

        onNodesDelete?.(matchingNodes);
        emitNodeChanges(nodeChanges);
      }

      if (hasMatchingNodes || hasMatchingEdges) {
        onDelete?.({ nodes: matchingNodes, edges: matchingEdges });
      }

      return { deletedNodes: matchingNodes, deletedEdges: matchingEdges };
    },
    /**
     * Partial is defined as "the 2 nodes/areas are intersecting partially".
     * If a is contained in b or b is contained in a, they are both
     * considered fully intersecting.
     */
    getIntersectingNodes: (nodeOrRect, partially = true, nodes) => {
      const isRect = isRectObject(nodeOrRect);
      const nodeRect = isRect ? nodeOrRect : getNodeRect(nodeOrRect);
      const hasNodesOption = nodes !== undefined;

      if (!nodeRect) {
        return [];
      }

      const { nodeOrigin } = optionsStore.getState();
      const { nodeLookup, nodes: currentNodes } = nodesStore.getState();
      return (nodes || currentNodes).filter((n) => {
        const internalNode = nodeLookup.get(n.id);

        if (internalNode && !isRect && (n.id === nodeOrRect.id || !internalNode.internals.positionAbsolute)) {
          return false;
        }

        const currNodeRect = nodeToRect(hasNodesOption ? n : internalNode!, nodeOrigin);
        // Candidate nodes retain their own positions; only resolve the parent's offset.
        if (hasNodesOption && n.parentId && !isInternalNodeBase(n)) {
          const parent = nodeLookup.get(n.parentId);
          if (parent) {
            currNodeRect.x += parent.internals.positionAbsolute.x;
            currNodeRect.y += parent.internals.positionAbsolute.y;
          }
        }
        const overlappingArea = getOverlappingArea(currNodeRect, nodeRect);
        const partiallyVisible = partially && overlappingArea > 0;

        return (
          partiallyVisible ||
          isRectFullyOverlapped(overlappingArea, currNodeRect) ||
          isRectFullyOverlapped(overlappingArea, nodeRect)
        );
      }) as NodeType[];
    },
    isNodeIntersecting: (nodeOrRect, area, partially = true) => {
      const isRect = isRectObject(nodeOrRect);
      const nodeRect = isRect ? nodeOrRect : getNodeRect(nodeOrRect);

      if (!nodeRect) {
        return false;
      }

      const overlappingArea = getOverlappingArea(nodeRect, area);
      const partiallyVisible = partially && overlappingArea > 0;

      return (
        partiallyVisible || isRectFullyOverlapped(overlappingArea, area) || isRectFullyOverlapped(overlappingArea, nodeRect)
      );
    },
    updateNode,
    updateNodeData: (id, dataUpdate, options = { replace: false }) => {
      updateNode(
        id,
        (node) => {
          const nextData = typeof dataUpdate === 'function' ? dataUpdate(node) : dataUpdate;
          return options.replace ? { ...node, data: nextData } : { ...node, data: { ...node.data, ...nextData } };
        },
        options
      );
    },
    changeParent: (nodeId: string, parentId: string | null) => {
      changeParentNode(
        nodeId,
        nodesStore.getState().nodeLookup,
        parentId,
        optionsStore.getState().nodeOrigin,
        ({ nodeId, parentId, x, y }) => {
          updateNode(nodeId, {
            parentId: parentId ?? undefined,
            position: { x, y },
          } as Partial<NodeType>);
        }
      );
    },
    updateEdge,
    updateEdgeData: (id, dataUpdate, options = { replace: false }) => {
      updateEdge(
        id,
        (edge) => {
          const nextData = typeof dataUpdate === 'function' ? dataUpdate(edge) : dataUpdate;
          return options.replace ? { ...edge, data: nextData } : { ...edge, data: { ...edge.data, ...nextData } };
        },
        options
      );
    },
    getNodesBounds: (nodes: (NodeType | InternalNode | string)[]): Rect => {
      const { nodeLookup } = nodesStore.getState();
      const { nodeOrigin } = optionsStore.getState();
      return getNodesBounds(nodes, { nodeLookup, nodeOrigin });
    },
    getNodeConnections: ({ type, handleId, nodeId }) =>
      getConnectionsFromLookup(edgesStore.getState().connectionLookup, { nodeId, type, handleId }),
    fitView: async (options: FitViewOptions<NodeType> | undefined) => {
      // We either create a new Promise or reuse the existing one
      // Even if fitView is called multiple times in a row, we only end up with a single Promise
      const fitViewResolver = optionsStore.getState().fitViewResolver ?? withResolvers<boolean>();

      // We schedule a fitView by setting fitViewQueued and triggering a setNodes
      optionsStore.setState({ fitViewQueued: true, fitViewOptions: options, fitViewResolver });
      batchContext.nodeQueue.push((nodes) => [...nodes]);

      return fitViewResolver.promise;
    },
  };

  return {
    ...generalHelper,
    ...viewportHelper,
    viewportInitialized,
  };
}
