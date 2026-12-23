import { createContext, ReactNode, useContext, useMemo } from 'react';
import { EdgeChange, NodeChange, NodeChangeset, EdgeChangeset } from '@xyflow/system';

import { useReactFlowStoreApi } from '../../hooks/useReactFlowStore';
import { getElementsDiffChanges } from '../../utils';
import { Queue, QueueItem } from './types';
import type { Edge, Node } from '../../types';
import { useQueue } from './useQueue';

const BatchContext = createContext<{
  nodeQueue: Queue<Node>;
  edgeQueue: Queue<Edge>;
} | null>(null);

/**
 * This is a context provider that holds and processes the node and edge update queues
 * that are needed to handle setNodes, addNodes, setEdges and addEdges.
 *
 * @internal
 */
export function BatchProvider<NodeType extends Node = Node, EdgeType extends Edge = Edge>({
  children,
}: {
  children: ReactNode;
}) {
  const { optionsStore, nodesStore, edgesStore } = useReactFlowStoreApi<NodeType, EdgeType>();

  const nodeQueueHandler = (queueItems: QueueItem<NodeType>[]) => {
    const { nodes = [], nodeLookup } = nodesStore.getState();
    const { onNodesChange, fitViewQueued, onNodesChangeMiddlewareMap, setNodes, hasDefaultNodes } =
      optionsStore.getState();

    /*
     * This is essentially an `Array.reduce` in imperative clothing. Processing
     * this queue is a relatively hot path so we'd like to avoid the overhead of
     * array methods where we can.
     */
    let next = nodes;
    for (const payload of queueItems) {
      next = typeof payload === 'function' ? payload(next) : payload;
    }

    let changes = getElementsDiffChanges({
      items: next,
      lookup: nodeLookup,
    }) as NodeChange<NodeType>[];

    for (const middleware of onNodesChangeMiddlewareMap.values()) {
      changes = middleware(changes);
    }

    if (hasDefaultNodes) {
      setNodes(next);
    }

    // We only want to fire onNodesChange if there are changes to the nodes
    if (changes.length > 0) {
      onNodesChange?.(new NodeChangeset(changes));
    } else if (fitViewQueued) {
      // If there are no changes to the nodes, we still need to call setNodes
      // to trigger a re-render and fitView.
      window.requestAnimationFrame(() => {
        const { fitViewQueued, setNodes } = optionsStore.getState();
        const { nodes } = nodesStore.getState();
        if (fitViewQueued) {
          setNodes(nodes);
        }
      });
    }
  };

  const nodeQueue = useQueue<NodeType>(nodeQueueHandler);

  const edgeQueueHandler = (queueItems: QueueItem<EdgeType>[]) => {
    const { edges = [], edgeLookup } = edgesStore.getState();
    const { setEdges, hasDefaultEdges, onEdgesChange, onEdgesChangeMiddlewareMap } = optionsStore.getState();

    let next = edges;
    for (const payload of queueItems) {
      next = typeof payload === 'function' ? payload(next) : payload;
    }

    if (hasDefaultEdges) {
      setEdges(next);
    } else if (onEdgesChange) {
      let changes = getElementsDiffChanges({
        items: next,
        lookup: edgeLookup,
      }) as EdgeChange<EdgeType>[];

      for (const middleware of onEdgesChangeMiddlewareMap.values()) {
        changes = middleware(changes);
      }

      if (changes.length > 0 || onEdgesChangeMiddlewareMap.size === 0) {
        onEdgesChange(new EdgeChangeset(changes));
      }
    }
  };
  const edgeQueue = useQueue<EdgeType>(edgeQueueHandler);

  const value = useMemo(
    () => ({ nodeQueue, edgeQueue }) as unknown as { nodeQueue: Queue<Node>; edgeQueue: Queue<Edge> },
    [nodeQueue, edgeQueue]
  );

  return <BatchContext.Provider value={value}>{children}</BatchContext.Provider>;
}

export function useBatchContext() {
  const batchContext = useContext(BatchContext);

  if (!batchContext) {
    throw new Error('useBatchContext must be used within a BatchProvider');
  }

  return batchContext;
}
