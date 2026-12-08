import { type DistributivePick, getElementsData, shallowElementData } from '@xyflow/system';
import { useSyncExternalStore } from 'react';

import { useEqualSelector, useReactFlowStoreApi, useShallow } from './useReactFlowStore';
import type { Node } from '../types';

/**
 * This hook lets you subscribe to changes of a specific nodes `data` object.
 *
 * @public
 * @returns An object (or array of object) with `id`, `type`, `data` representing each node.
 *
 * @example
 *```jsx
 *import { useNodesData } from '@xyflow/react';
 *
 *export default function() {
 *  const nodeData = useNodesData('nodeId-1');
 *  const nodesData = useNodesData(['nodeId-1', 'nodeId-2']);
 *
 *  return null;
 *}
 *```
 */
export function useNodesData<NodeType extends Node = Node>(
  /** The id of the node to get the data from. */
  nodeId: string
): DistributivePick<NodeType, 'id' | 'type' | 'data'> | null;
export function useNodesData<NodeType extends Node = Node>(
  /** The ids of the nodes to get the data from. */
  nodeIds: string[]
): DistributivePick<NodeType, 'id' | 'type' | 'data'>[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useNodesData(nodeIds: string | string[]): any {
  const isSingleId = !Array.isArray(nodeIds);
  const { optionsStore, nodesStore } = useReactFlowStoreApi();
  const ids = useShallow((value: string | string[]) => new Set(typeof value === 'string' ? [value] : value))(nodeIds);
  const subscribe = (onStoreChange: () => void) => optionsStore.getState().pubSub.subscribeToNodes(ids, onStoreChange);
  const selectSnapshot = useEqualSelector(() => {
    const { nodeLookup } = nodesStore.getState();
    return getElementsData(isSingleId ? nodeIds : Array.from(ids), (id) => nodeLookup.get(id));
  }, shallowElementData);
  const getSnapshot = () => selectSnapshot(undefined);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
