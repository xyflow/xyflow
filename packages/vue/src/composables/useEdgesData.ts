import type { DistributivePick } from '@xyflow/system';
import type { ComputedRef, MaybeRefOrGetter } from 'vue';
import type { Edge } from '../types';
import { getElementsData, shallowElementData } from '@xyflow/system';
import { computed, toValue } from 'vue';
import { warn } from '../utils';
import { useVueFlow } from './useVueFlow';

// `DistributivePick` (over `Pick`) distributes across a union `EdgeType`, so the result is a discriminated
// union — checking `.type` narrows `.data`.
type EdgeData<EdgeType extends Edge = Edge> = DistributivePick<EdgeType, 'id' | 'type' | 'data'>;

/**
 * Composable that lets you subscribe to changes of a specific edge's `data` object.
 *
 * @public
 * @param edgeId - The id (or ids) of the edge to get the data from
 * @returns An object (or array of objects) with `id`, `type`, `data` representing each edge
 */
export function useEdgesData<EdgeType extends Edge = Edge>(
  edgeId: MaybeRefOrGetter<string>,
): ComputedRef<EdgeData<EdgeType> | null>;
export function useEdgesData<EdgeType extends Edge = Edge>(
  edgeIds: MaybeRefOrGetter<string[]>,
): ComputedRef<EdgeData<EdgeType>[]>;
export function useEdgesData(_edgeIds: any): any {
  const { getEdge } = useVueFlow();

  return computed<EdgeData | EdgeData[] | null>({
    get(prev) {
      const next = getElementsData(toValue(_edgeIds), getEdge) as EdgeData | EdgeData[] | null;

      // keep the previous val when the shallow `{ id, type, data }` shape is unchanged,
      // so consumers don't re-run on unrelated edge updates like selection
      return prev !== undefined && prev !== null && shallowElementData(next, prev) ? prev : next;
    },
    set() {
      warn('You are trying to set edge data via useEdgesData. This is not supported.');
    },
  });
}
