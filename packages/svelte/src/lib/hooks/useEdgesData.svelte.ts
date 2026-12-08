import { shallowEdgeData, type DistributivePick } from '@xyflow/system';

import type { Edge } from '#lib/types/index.js';
import { useSvelteFlowStore } from '#lib/store/index.js';

/**
 * Hook for receiving data of one or multiple edges
 *
 * @public
 * @param params - A function that returns the edge id(s) to get the data from
 * @returns An array of data objects
 */
export function useEdgesData<EdgeType extends Edge = Edge>(
  params: () => { edgeIds: string | null | undefined }
): { current: DistributivePick<EdgeType, 'id' | 'data' | 'type'> | null };
export function useEdgesData<EdgeType extends Edge = Edge>(
  params: () => { edgeIds: string[] }
): { current: DistributivePick<EdgeType, 'id' | 'data' | 'type'>[] };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useEdgesData(params: () => { edgeIds: any }): any {
  const { edges, edgeLookup } = $derived(useSvelteFlowStore());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let prevEdgesData: any[] = [];
  let initialRun = true;

  const edgeData = $derived.by(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    edges;
    const { edgeIds } = params();
    const nextEdgesData = [];
    const isArrayOfIds = Array.isArray(edgeIds);
    const _edgeIds = isArrayOfIds ? edgeIds : edgeIds != null ? [edgeIds] : [];

    for (const edgeId of _edgeIds) {
      const edge = edgeLookup.get(edgeId);
      if (edge) {
        nextEdgesData.push({
          id: edge.id,
          type: edge.type,
          data: edge.data
        });
      }
    }

    if (!shallowEdgeData(nextEdgesData, prevEdgesData) || initialRun) {
      prevEdgesData = nextEdgesData;
      initialRun = false;
    }

    return isArrayOfIds ? prevEdgesData : (prevEdgesData[0] ?? null);
  });

  return {
    get current() {
      return edgeData;
    }
  };
}
