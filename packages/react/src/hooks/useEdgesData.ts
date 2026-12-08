import { type DistributivePick, shallowEdgeData } from '@xyflow/system';
import { useSyncExternalStore } from 'react';

import { useEqualSelector, useReactFlowStoreApi, useShallow } from './useReactFlowStore';
import type { Edge } from '../types';

/**
 * This hook lets you subscribe to changes of a specific edges `data` object.
 *
 * @public
 * @returns An object (or array of object) with `id`, `type`, `data` representing each edge.
 *
 * @example
 *```jsx
 *import { useEdgesData } from '@xyflow/react';
 *
 *export default function() {
 *  const edgeData = useEdgesData('edgeId-1');
 *  const edgesData = useEdgesData(['edgeId-1', 'edgeId-2']);
 *
 *  return null;
 *}
 *```
 */
export function useEdgesData<EdgeType extends Edge = Edge>(
  /** The id of the edge to get the data from. */
  edgeId: string
): DistributivePick<EdgeType, 'id' | 'type' | 'data'> | null;
export function useEdgesData<EdgeType extends Edge = Edge>(
  /** The ids of the edges to get the data from. */
  edgeIds: string[]
): DistributivePick<EdgeType, 'id' | 'type' | 'data'>[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useEdgesData(edgeIds: string | string[]): any {
  const isSingleId = !Array.isArray(edgeIds);
  const { optionsStore, edgesStore } = useReactFlowStoreApi();
  const ids = useShallow((value: string | string[]) => new Set(typeof value === 'string' ? [value] : value))(edgeIds);
  const subscribe = (onStoreChange: () => void) => optionsStore.getState().pubSub.subscribeToEdges(ids, onStoreChange);
  const selectSnapshot = useEqualSelector(() => {
    const { edgeLookup } = edgesStore.getState();
    const data: Pick<Edge, 'id' | 'type' | 'data'>[] = [];

    for (const id of ids) {
      const edge = edgeLookup.get(id);
      if (edge) {
        data.push({ id: edge.id, type: edge.type, data: edge.data });
      }
    }

    return isSingleId ? (data[0] ?? null) : data;
  }, shallowEdgeData);
  const getSnapshot = () => selectSnapshot(undefined);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
