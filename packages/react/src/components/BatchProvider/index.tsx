import { createContext, type MutableRefObject, ReactNode, useContext, useMemo, useRef } from 'react';
import { EdgeChange, NodeChange, NodeChangeset, EdgeChangeset } from '@xyflow/system';

import { useReactFlowStoreApi } from '../../hooks/useReactFlowStore';
import { getElementsDiffChanges } from '../../utils';
import { Queue, QueueItem } from './types';
import type { Edge, Node } from '../../types';
import { useQueue } from './useQueue';

const BatchContext = createContext<{
  nodeQueue: Queue<Node>;
  edgeQueue: Queue<Edge>;
  committedElementsRef: MutableRefObject<{ nodes?: Node[]; edges?: Edge[] }>;
} | null>(null);

/*
 * An array is based on the elements of the store at the time of the call. Comparing it with
 * newer elements would remove the ones that were added in the meantime.
 */
const hasOnlyUpdaters = <T,>(queueItems: QueueItem<T>[]) => queueItems.every((item) => typeof item === 'function');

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

  /*
   * The latest `nodes` and `edges` props. The StoreUpdater passes them to the store in a
   * passive effect, so the store can still be outdated when a queue gets processed.
   */
  const committedElementsRef = useRef<{ nodes?: Node[]; edges?: Edge[] }>({});

  const nodeQueueHandler = (queueItems: QueueItem<NodeType>[]) => {
    const { nodes: committedNodes } = committedElementsRef.current;
    if (
      committedNodes &&
      committedNodes !== nodesStore.getState().nodes &&
      !optionsStore.getState().hasDefaultNodes &&
      hasOnlyUpdaters(queueItems)
    ) {
      optionsStore.getState().setNodes(committedNodes as NodeType[]);
    }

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
    const { edges: committedEdges } = committedElementsRef.current;
    if (
      committedEdges &&
      committedEdges !== edgesStore.getState().edges &&
      !optionsStore.getState().hasDefaultEdges &&
      hasOnlyUpdaters(queueItems)
    ) {
      optionsStore.getState().setEdges(committedEdges as EdgeType[]);
    }

    const { edges = [], edgeLookup } = edgesStore.getState();
    const { setEdges, hasDefaultEdges, onEdgesChange } = optionsStore.getState();

    let next = edges;
    for (const payload of queueItems) {
      next = typeof payload === 'function' ? payload(next) : payload;
    }

    if (hasDefaultEdges) {
      setEdges(next);
    } else if (onEdgesChange) {
      const changes = getElementsDiffChanges({
        items: next,
        lookup: edgeLookup,
      }) as EdgeChange<EdgeType>[];
      onEdgesChange?.(new EdgeChangeset(changes));
    }
  };
  const edgeQueue = useQueue<EdgeType>(edgeQueueHandler);

  const value = useMemo(
    () =>
      ({ nodeQueue, edgeQueue, committedElementsRef }) as unknown as {
        nodeQueue: Queue<Node>;
        edgeQueue: Queue<Edge>;
        committedElementsRef: MutableRefObject<{ nodes?: Node[]; edges?: Edge[] }>;
      },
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
